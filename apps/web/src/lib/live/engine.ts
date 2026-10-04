import "server-only";

import { analyze, EMERGENCY_WINDOW_MS, type BrandOptions } from "@jagalive/detection";
import { prisma, type Prisma } from "@jagalive/db";
import {
  actionPolicySchema,
  computeSessionStats,
  DEFAULT_ACTION_POLICY,
  PLAN_DEFINITIONS,
  quotaSeconds,
  resolveAction,
  type DetectionLayer,
  type ModerationAction,
} from "@jagalive/shared";

import { syncSubscription, syncSubscriptionNow } from "@/lib/billing/subscription";
import { getActiveRules } from "@/lib/detection/rules-store";

import { parseSimMessageId } from "./ids";
import { MessagePipeline } from "./pipeline";
import { MockProvider } from "./mock-provider";
import type { EndReason, FeedItem, FeedVerdict, LiveStats } from "./types";

/**
 * Mesin Live Simulasi. Seluruh pemrosesan berjalan di dalam proses Next.js (tanpa worker):
 * koneksi SSE memanggil `advanceSession` secara berkala. Penentu utama kebenarannya adalah
 * `LiveSession.processedUntil` yang DIKLAIM secara atomik, sehingga tiap pesan diproses tepat
 * satu kali walau ada beberapa tab/koneksi pada sesi yang sama.
 */

/** Sesi aktif tanpa detak lebih lama dari ini dianggap ditinggalkan dan ditutup. */
export const STALE_AFTER_MS = 120_000;
const FREE_PLAN_HOURS = PLAN_DEFINITIONS[0]!.liveHoursQuota;

/** Berapa pesan sebelum batch yang diputar ulang untuk melanjutkan jendela waktu deteksi banjir (≈ 70 detik). */
const FLOOD_WARMUP_MESSAGES = 80;

const SEVERITY: Record<ModerationAction, number> = { FLAG: 0, DELETE: 1, TIMEOUT: 2, BAN: 3 };

const sessionInclude = {
  channel: {
    include: {
      settings: true,
      wordLists: true,
      whitelistedUsers: true,
      user: { select: { id: true, subscription: { include: { plan: true } } } },
    },
  },
} satisfies Prisma.LiveSessionInclude;

type SessionWithContext = Prisma.LiveSessionGetPayload<{ include: typeof sessionInclude }>;

/** Pengaturan perlindungan merek channel ini, atau undefined bila nonaktif / belum ada nama produk. */
export function brandOptionsOf(session: {
  channel: {
    settings: { brandProtection: boolean; brandBlockDisparage: boolean; brandBlockComparison: boolean } | null;
    wordLists: { type: string; word: string }[];
  };
}): BrandOptions | undefined {
  const settings = session.channel.settings;
  if (!settings?.brandProtection) return undefined;
  const terms = session.channel.wordLists.filter((w) => w.type === "BRAND").map((w) => w.word);
  if (terms.length === 0) return undefined;
  return { terms, disparage: settings.brandBlockDisparage, comparison: settings.brandBlockComparison };
}

// ───────────────────────────── Kuota ─────────────────────────────

/** Kuota (detik) dan pemakaian dari sesi yang sudah selesai. null = tanpa batas. */
function quotaOf(session: SessionWithContext): { totalSeconds: number | null; usedBeforeSeconds: number } {
  const subscription = session.channel.user.subscription;
  const hours = subscription ? subscription.plan.liveHoursQuota : FREE_PLAN_HOURS;
  return { totalSeconds: quotaSeconds(hours ?? null), usedBeforeSeconds: subscription?.liveSecondsUsed ?? 0 };
}

/** Sisa kuota (detik) bagi pengguna untuk sesi BARU. null = tanpa batas. */
export async function remainingQuotaForUser(userId: string): Promise<number | null> {
  await syncSubscription(userId);
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: { liveSecondsUsed: true, plan: { select: { liveHoursQuota: true } } },
  });
  const total = quotaSeconds(subscription ? subscription.plan.liveHoursQuota : FREE_PLAN_HOURS);
  return total === null ? null : Math.max(total - (subscription?.liveSecondsUsed ?? 0), 0);
}

// ───────────────────────────── Siklus sesi ─────────────────────────────

/** Tutup sesi (sekali saja) dan tambahkan durasinya ke pemakaian kuota. */
export async function endSession(sessionId: string, endedAt: Date): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const session = await tx.liveSession.findUnique({
      where: { id: sessionId },
      select: { startedAt: true, channel: { select: { userId: true } } },
    });
    if (!session) return false;
    const closed = await tx.liveSession.updateMany({
      where: { id: sessionId, status: "ACTIVE" },
      data: { status: "ENDED", endedAt },
    });
    if (closed.count === 0) return false; // sudah ditutup oleh proses lain
    const seconds = Math.max(0, Math.floor((endedAt.getTime() - session.startedAt.getTime()) / 1000));
    await tx.subscription.updateMany({
      where: { userId: session.channel.userId },
      data: { liveSecondsUsed: { increment: seconds } },
    });
    return true;
  });
}

/** Tutup sesi aktif milik pengguna yang ditinggalkan (tab ditutup tanpa menekan Berhenti). */
export async function reapStaleSessions(userId: string, now = new Date()): Promise<number> {
  const active = await prisma.liveSession.findMany({
    where: { status: "ACTIVE", channel: { userId } },
    select: { id: true, startedAt: true, lastTickAt: true },
  });
  let reaped = 0;
  for (const s of active) {
    const lastSeen = s.lastTickAt ?? s.startedAt;
    if (now.getTime() - lastSeen.getTime() > STALE_AFTER_MS && (await endSession(s.id, lastSeen))) reaped++;
  }
  return reaped;
}

export async function findActiveSession(userId: string) {
  return prisma.liveSession.findFirst({
    where: { status: "ACTIVE", isSimulated: true, channel: { userId } },
    orderBy: { startedAt: "desc" },
  });
}

export async function loadOwnedSession(sessionId: string, userId: string): Promise<SessionWithContext | null> {
  return prisma.liveSession.findFirst({ where: { id: sessionId, channel: { userId } }, include: sessionInclude });
}

// ───────────────────────────── Pemrosesan pesan ─────────────────────────────

export type AdvanceOutcome = { state: "active" | "ended" | "missing"; processed: number; endedBy?: EndReason };

/**
 * Proses pesan baru sejak `processedUntil`: deteksi → keputusan aksi (kebijakan eskalasi per pelanggar
 * dalam sesi) → tulis ModerationLog + statistik. Aman dipanggil bersamaan dari banyak koneksi.
 */
export async function advanceSession(sessionId: string, now = new Date()): Promise<AdvanceOutcome> {
  let session = await prisma.liveSession.findUnique({ where: { id: sessionId }, include: sessionInclude });
  if (!session) return { state: "missing", processed: 0 };
  // Periode langganan lewat di tengah sesi: perbarui (kuota direset / paket turun), lalu baca ulang.
  const subscription = session.channel.user.subscription;
  if (subscription && subscription.currentPeriodEnd.getTime() <= now.getTime()) {
    if ((await syncSubscriptionNow(session.channel.user.id, now)) !== "none") {
      session = await prisma.liveSession.findUnique({ where: { id: sessionId }, include: sessionInclude });
      if (!session) return { state: "missing", processed: 0 };
    }
  }
  if (session.status === "ENDED") return { state: "ended", processed: 0 };

  // Kuota: pesan diproses sampai batas kuota, lalu sesi ditutup.
  const quota = quotaOf(session);
  const allowedMs = quota.totalSeconds === null ? Infinity : Math.max(0, (quota.totalSeconds - quota.usedBeforeSeconds) * 1000);
  const cutoff = session.startedAt.getTime() + allowedMs;
  const effectiveNow = new Date(Math.min(now.getTime(), cutoff));
  const quotaExhausted = now.getTime() >= cutoff;

  const provider = new MockProvider({
    seed: session.seed,
    startedAt: session.startedAt,
    brandTerms: session.brandTerms,
    now: () => effectiveNow,
  });
  const { messages, nextCursor } = await provider.poll(session.processedUntil);

  let processed = 0;
  if (messages.length > 0) processed = await processBatch(session, messages, nextCursor, now, provider);
  else await prisma.liveSession.updateMany({ where: { id: sessionId, status: "ACTIVE" }, data: { lastTickAt: now } });

  if (quotaExhausted) {
    await endSession(sessionId, new Date(cutoff));
    return { state: "ended", processed, endedBy: "quota" };
  }
  return { state: "active", processed };
}

async function processBatch(
  session: SessionWithContext,
  messages: Awaited<ReturnType<MockProvider["poll"]>>["messages"],
  nextCursor: number,
  now: Date,
  provider: MockProvider,
): Promise<number> {
  const settings = session.channel.settings;
  const policy = actionPolicySchema.safeParse(settings?.actionPolicy).data ?? DEFAULT_ACTION_POLICY;
  const simulationMode = settings?.simulationMode ?? false;
  const context = {
    // Aturan global dari database (dikelola admin); bila kosong dipakai aturan bawaan paket.
    rules: await getActiveRules(),
    sensitivity: settings?.sensitivity ?? ("NORMAL" as const),
    blockAllLinks: settings?.blockAllLinks ?? false,
    blockSuspiciousDomains: settings?.blockSuspiciousDomains ?? true,
    channelBlacklist: session.channel.wordLists.filter((w) => w.type === "BLACKLIST").map((w) => w.word),
    channelWhitelist: session.channel.wordLists.filter((w) => w.type === "WHITELIST").map((w) => w.word),
    whitelistedUserIds: session.channel.whitelistedUsers.map((u) => u.youtubeUserId),
    // Perlindungan merek: hanya aktif bila kreator menyalakannya dan sudah mengisi nama produk.
    brand: brandOptionsOf(session),
  };

  // Riwayat pelanggaran dan ban per penulis di sesi ini (dari log yang sudah ada).
  const existing = await prisma.moderationLog.findMany({
    where: { sessionId: session.id },
    select: { authorId: true, action: true, undone: true, detectionLayer: true, youtubeMessageId: true, createdAt: true },
  });
  const violations = new Map<string, number>();
  const bannedAt = new Map<string, number>();
  for (const log of existing) {
    if (log.undone) continue;
    // Aksi manual dan pelanggaran merek tidak menaikkan eskalasi hapus → timeout → ban.
    if (log.detectionLayer !== "MANUAL" && log.detectionLayer !== "BRAND") {
      violations.set(log.authorId, (violations.get(log.authorId) ?? 0) + 1);
    }
    if (log.action === "BAN") {
      const index = parseSimMessageId(log.youtubeMessageId)?.index;
      if (index !== undefined) bannedAt.set(log.authorId, Math.min(bannedAt.get(log.authorId) ?? Infinity, index));
    }
  }

  const authorIds = [...new Set(messages.map((m) => m.authorId))];
  const reputation = new Map(
    (await prisma.spammerReputation.findMany({ where: { youtubeUserId: { in: authorIds } } })).map((r) => [
      r.youtubeUserId,
      r.violationCount,
    ]),
  );

  // Perangkai penilaian: nama akun, banjir, AI (paket Pro), dan Mode Darurat. Jendela waktu banjir dan hitungan
  // lonjakan dilanjutkan dari pesan/log sebelum batch ini, sehingga hasilnya sama walau batch dipecah berbeda.
  const firstIndex = messages[0]?.index ?? session.processedUntil;
  const lastDetectionAt = messages[0] ? messages[0].publishedAt.getTime() : now.getTime();
  const pipeline = new MessagePipeline({
    context,
    checkAuthorNames: settings?.checkAuthorNames ?? true,
    floodProtection: settings?.floodProtection ?? true,
    emergencyMode: settings?.emergencyMode ?? false,
    aiDetection: session.channel.user.subscription?.plan.aiDetection ?? false,
    emergencyUntil: session.emergencyUntil?.getTime() ?? null,
    recentDetections: existing
      .filter((log) => log.detectionLayer !== "MANUAL" && log.createdAt.getTime() >= lastDetectionAt - EMERGENCY_WINDOW_MS)
      .map((log) => log.createdAt.getTime()),
  });
  const warmFrom = Math.max(0, firstIndex - FLOOD_WARMUP_MESSAGES);
  pipeline.warm(
    Array.from({ length: firstIndex - warmFrom }, (_, i) => provider.messageAt(warmFrom + i)).map((m) => ({
      authorId: m.authorId,
      authorName: m.authorName,
      text: m.text,
      at: m.publishedAt.getTime(),
    })),
  );

  let checked = 0;
  const newLogs: Prisma.ModerationLogCreateManyInput[] = [];
  for (const message of messages) {
    // Akun yang sudah di-ban tidak bisa mengirim pesan lagi.
    const ban = bannedAt.get(message.authorId);
    if (ban !== undefined && ban < message.index) continue;

    checked++;
    const result = await pipeline.evaluate(
      { authorId: message.authorId, authorName: message.authorName, text: message.text, at: message.publishedAt.getTime() },
      reputation.get(message.authorId) ?? 0,
    );
    if (!result.isSpam || !result.layer) continue;

    let action: ModerationAction;
    if (result.layer === "BRAND") {
      // Kritik/perbandingan terhadap produk cukup dihapus: tanpa eskalasi timeout/ban dan tanpa catatan reputasi spammer.
      action = simulationMode ? "FLAG" : "DELETE";
    } else {
      const violationNumber = (violations.get(message.authorId) ?? 0) + 1;
      violations.set(message.authorId, violationNumber);
      action = resolveAction(policy, violationNumber, simulationMode).action;
      if (action === "BAN") bannedAt.set(message.authorId, message.index);
    }

    newLogs.push({
      sessionId: session.id,
      youtubeMessageId: message.id,
      authorId: message.authorId,
      authorName: message.authorName,
      message: message.text,
      normalizedMessage: result.normalized,
      detectionLayer: result.layer,
      matchedRule: result.matchedRule,
      score: result.score,
      action,
      createdAt: message.publishedAt,
    });
  }

  const stats = computeSessionStats(newLogs.map((l) => ({ action: l.action as ModerationAction, undone: false })));
  const removedPerAuthor = new Map<string, number>();
  for (const log of newLogs) {
    if (log.action !== "FLAG" && log.detectionLayer !== "BRAND") {
      removedPerAuthor.set(log.authorId, (removedPerAuthor.get(log.authorId) ?? 0) + 1);
    }
  }

  // Paling banyak TIGA query di dalam transaksi, berapa pun jumlah pesannya. Sebelumnya reputasi di-upsert satu per
  // akun; pada database berlatensi tinggi (mis. Neon dari region lain) transaksi melewati batas waktu dan seluruh
  // batch gagal berulang-ulang.
  return prisma.$transaction(
    async (tx) => {
      // Klaim rentang pesan secara atomik sekaligus menaikkan statistik; bila kalah balapan, proses lain sudah menanganinya.
      const claim = await tx.liveSession.updateMany({
        where: { id: session.id, status: "ACTIVE", processedUntil: session.processedUntil },
        data: {
          processedUntil: nextCursor,
          lastTickAt: now,
          messagesChecked: { increment: checked },
          spamDeleted: { increment: stats.spamDeleted },
          usersTimedOut: { increment: stats.usersTimedOut },
          usersBanned: { increment: stats.usersBanned },
          // Mode Darurat: simpan waktu berakhirnya (tanpa nilai berarti tidak diubah).
          ...(pipeline.emergencyUntil ? { emergencyUntil: pipeline.emergencyUntil } : {}),
        },
      });
      if (claim.count === 0) return 0;

      if (newLogs.length > 0) await tx.moderationLog.createMany({ data: newLogs, skipDuplicates: true });

      // Reputasi lintas channel: pelanggaran yang benar-benar menghapus pesan menambah catatan akun itu (satu query).
      if (removedPerAuthor.size > 0) {
        const ids = [...removedPerAuthor.keys()];
        const counts = [...removedPerAuthor.values()];
        await tx.$executeRaw`
          INSERT INTO "SpammerReputation" ("youtubeUserId", "violationCount", "lastSeenAt")
          SELECT t.id, t.cnt, (now() at time zone 'utc')
          FROM UNNEST(${ids}::text[], ${counts}::int[]) AS t(id, cnt)
          ON CONFLICT ("youtubeUserId") DO UPDATE
            SET "violationCount" = "SpammerReputation"."violationCount" + EXCLUDED."violationCount",
                "lastSeenAt" = EXCLUDED."lastSeenAt"`;
      }
      return checked;
    },
    { maxWait: 10_000, timeout: 30_000 },
  );
}

// ───────────────────────────── Tampilan feed ─────────────────────────────

type LogRow = {
  youtubeMessageId: string;
  action: ModerationAction;
  detectionLayer: DetectionLayer;
  matchedRule: string | null;
  score: number;
  undone: boolean;
};

export function toVerdict(log: LogRow): FeedVerdict {
  return {
    action: log.action,
    layer: log.detectionLayer,
    rule: log.matchedRule,
    score: log.score,
    undone: log.undone,
    manual: log.detectionLayer === "MANUAL",
  };
}

/**
 * Bangun item feed untuk indeks [from, to). Pesan dibangkitkan ulang dari seed, vonisnya dibaca dari log.
 * Pesan dari akun yang sudah di-ban sebelumnya tidak ditampilkan (konsisten dengan pemrosesan).
 */
export async function buildFeedItems(
  session: Pick<SessionWithContext, "id" | "seed" | "startedAt" | "brandTerms">,
  from: number,
  to: number,
): Promise<FeedItem[]> {
  if (to <= from) return [];
  const provider = new MockProvider({ seed: session.seed, startedAt: session.startedAt, brandTerms: session.brandTerms });
  const messages = Array.from({ length: to - from }, (_, i) => provider.messageAt(from + i));

  const logs = await prisma.moderationLog.findMany({
    where: { sessionId: session.id, OR: [{ youtubeMessageId: { in: messages.map((m) => m.id) } }, { action: "BAN", undone: false }] },
    select: {
      youtubeMessageId: true,
      authorId: true,
      action: true,
      detectionLayer: true,
      matchedRule: true,
      score: true,
      undone: true,
    },
  });
  const byId = new Map(logs.map((l) => [l.youtubeMessageId, l]));
  const bannedAt = new Map<string, number>();
  for (const log of logs) {
    if (log.action !== "BAN" || log.undone) continue;
    const index = parseSimMessageId(log.youtubeMessageId)?.index;
    if (index !== undefined) bannedAt.set(log.authorId, Math.min(bannedAt.get(log.authorId) ?? Infinity, index));
  }

  const items: FeedItem[] = [];
  for (const message of messages) {
    const ban = bannedAt.get(message.authorId);
    if (ban !== undefined && ban < message.index) continue;
    const log = byId.get(message.id);
    items.push({
      index: message.index,
      id: message.id,
      authorId: message.authorId,
      authorName: message.authorName,
      text: message.text,
      at: message.publishedAt.toISOString(),
      verdict: log ? toVerdict(log) : null,
    });
  }
  return items;
}

/** Status Mode Darurat untuk ditampilkan di Live Monitor. */
function emergencyState(until: Date | null, status: "ACTIVE" | "ENDED", now: Date): Pick<LiveStats, "emergencyActive" | "emergencySecondsLeft"> {
  const left = until && status === "ACTIVE" ? Math.max(0, Math.ceil((until.getTime() - now.getTime()) / 1000)) : 0;
  return { emergencyActive: left > 0, emergencySecondsLeft: left };
}

export async function getLiveStats(sessionId: string, now = new Date()): Promise<LiveStats | null> {
  const session = await prisma.liveSession.findUnique({ where: { id: sessionId }, include: sessionInclude });
  if (!session) return null;
  const quota = quotaOf(session);
  const end = session.endedAt ?? now;
  const elapsedSeconds = Math.max(0, Math.floor((end.getTime() - session.startedAt.getTime()) / 1000));
  const remainingSeconds =
    quota.totalSeconds === null
      ? null
      : Math.max(0, quota.totalSeconds - quota.usedBeforeSeconds - (session.status === "ACTIVE" ? elapsedSeconds : 0));
  return {
    messagesChecked: session.messagesChecked,
    spamDeleted: session.spamDeleted,
    usersTimedOut: session.usersTimedOut,
    usersBanned: session.usersBanned,
    elapsedSeconds,
    remainingSeconds,
    status: session.status,
    ...emergencyState(session.emergencyUntil, session.status, now),
  };
}

// ───────────────────────────── Aksi manual ─────────────────────────────

export type ManualKind = "DELETE" | "TIMEOUT" | "BAN" | "NOT_SPAM";

/**
 * Aksi manual kreator pada satu pesan: hapus/timeout/ban (menaikkan tindakan, tidak pernah menurunkan)
 * atau "tandai bukan spam" (membatalkan tindakan dan melaporkannya sebagai salah deteksi).
 * Statistik sesi dihitung ulang dari log sehingga selalu konsisten.
 */
export async function applyManualAction(
  session: Pick<SessionWithContext, "id" | "seed" | "startedAt" | "processedUntil" | "status" | "brandTerms">,
  messageId: string,
  kind: ManualKind,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = parseSimMessageId(messageId);
  if (!parsed || parsed.seed !== session.seed || parsed.index >= session.processedUntil) {
    return { ok: false, error: "Pesan tidak ditemukan di sesi ini." };
  }
  if (session.status !== "ACTIVE") return { ok: false, error: "Sesi sudah berakhir." };

  const existing = await prisma.moderationLog.findUnique({
    where: { sessionId_youtubeMessageId: { sessionId: session.id, youtubeMessageId: messageId } },
  });

  if (kind === "NOT_SPAM") {
    if (!existing || existing.undone) return { ok: false, error: "Pesan ini tidak sedang ditindak." };
    await prisma.moderationLog.update({
      where: { id: existing.id },
      data: { undone: true, fpStatus: existing.detectionLayer === "MANUAL" ? "NONE" : "PENDING" },
    });
  } else if (existing) {
    const target = kind as ModerationAction;
    if (!existing.undone && SEVERITY[existing.action] >= SEVERITY[target]) {
      return { ok: false, error: "Pesan ini sudah ditindak sama atau lebih berat." };
    }
    await prisma.moderationLog.update({ where: { id: existing.id }, data: { action: target, undone: false } });
  } else {
    const message = new MockProvider({ seed: session.seed, startedAt: session.startedAt, brandTerms: session.brandTerms }).messageAt(
      parsed.index,
    );
    await prisma.moderationLog.create({
      data: {
        sessionId: session.id,
        youtubeMessageId: message.id,
        authorId: message.authorId,
        authorName: message.authorName,
        message: message.text,
        normalizedMessage: analyze(message.text, { sensitivity: "NORMAL" }).normalized,
        detectionLayer: "MANUAL",
        matchedRule: "manual: ditindak kreator",
        score: 1,
        action: kind as ModerationAction,
        createdAt: message.publishedAt,
      },
    });
  }

  const logs = await prisma.moderationLog.findMany({ where: { sessionId: session.id }, select: { action: true, undone: true } });
  const stats = computeSessionStats(logs);
  await prisma.liveSession.update({ where: { id: session.id }, data: stats });
  return { ok: true };
}
