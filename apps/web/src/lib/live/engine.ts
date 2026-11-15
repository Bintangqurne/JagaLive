import "server-only";

import { analyze } from "@jagalive/detection";
import { prisma } from "@jagalive/db";
import {
  commitBatch,
  endSession,
  moderateBatch,
  moderationConfigOf,
  quotaOf,
  sessionInclude,
  summarizeHistory,
  type SessionWithContext,
} from "@jagalive/engine";
import { computeSessionStats, PLAN_DEFINITIONS, quotaSeconds, type DetectionLayer, type ModerationAction } from "@jagalive/shared";

import { syncSubscription, syncSubscriptionNow } from "@/lib/billing/subscription";

import { parseSimMessageId } from "./ids";
import { MockProvider } from "./mock-provider";
import type { EndReason, FeedItem, FeedVerdict, LiveStats } from "./types";

export { brandOptionsOf, endSession } from "@jagalive/engine";

/**
 * Mesin Live Simulasi. Seluruh pemrosesan berjalan di dalam proses Next.js (tanpa worker):
 * koneksi SSE memanggil `advanceSession` secara berkala. Penentu utama kebenarannya adalah
 * `LiveSession.processedUntil` yang DIKLAIM secara atomik, sehingga tiap pesan diproses tepat
 * satu kali walau ada beberapa tab/koneksi pada sesi yang sama.
 */

/** Sesi simulasi tanpa detak lebih lama dari ini dianggap ditinggalkan dan ditutup. */
export const STALE_AFTER_MS = 120_000;
/**
 * Sesi YouTube diproses worker yang memperbarui `lastTickAt` tiap beberapa detik. Batasnya lebih longgar supaya worker
 * yang sedang dinyalakan ulang sempat melanjutkan sesinya sendiri.
 */
export const YOUTUBE_STALE_AFTER_MS = 10 * 60_000;
const FREE_PLAN_HOURS = PLAN_DEFINITIONS[0]!.liveHoursQuota;

/** Berapa pesan sebelum batch yang diputar ulang untuk melanjutkan jendela waktu deteksi banjir (≈ 70 detik). */
const FLOOD_WARMUP_MESSAGES = 80;

const SEVERITY: Record<ModerationAction, number> = { FLAG: 0, DELETE: 1, TIMEOUT: 2, BAN: 3 };

// ───────────────────────────── Kuota ─────────────────────────────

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

/** Tutup sesi aktif milik pengguna yang ditinggalkan (tab ditutup tanpa menekan Berhenti, atau worker mati). */
export async function reapStaleSessions(userId: string, now = new Date()): Promise<number> {
  const active = await prisma.liveSession.findMany({
    where: { status: "ACTIVE", channel: { userId } },
    select: { id: true, startedAt: true, lastTickAt: true, isSimulated: true },
  });
  let reaped = 0;
  for (const s of active) {
    const lastSeen = s.lastTickAt ?? s.startedAt;
    const limit = s.isSimulated ? STALE_AFTER_MS : YOUTUBE_STALE_AFTER_MS;
    if (now.getTime() - lastSeen.getTime() > limit && (await endSession(s.id, lastSeen, "stale"))) reaped++;
  }
  return reaped;
}

/** Sesi Live Simulasi yang sedang berjalan. */
export async function findActiveSession(userId: string) {
  return prisma.liveSession.findFirst({
    where: { status: "ACTIVE", isSimulated: true, channel: { userId } },
    orderBy: { startedAt: "desc" },
  });
}

/** Siaran YouTube yang sedang dipantau worker. */
export async function findActiveYoutubeSession(userId: string) {
  return prisma.liveSession.findFirst({
    where: { status: "ACTIVE", isSimulated: false, channel: { userId } },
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
  // Sesi YouTube sungguhan diproses oleh worker (apps/worker), bukan oleh generator chat simulasi.
  if (!session.isSimulated) return { state: "active", processed: 0 };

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
    await endSession(sessionId, new Date(cutoff), "quota");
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
  // Riwayat pelanggaran, ban, dan deteksi terbaru di sesi ini (dari log yang sudah ada).
  const existing = await prisma.moderationLog.findMany({
    where: { sessionId: session.id },
    select: { authorId: true, action: true, undone: true, detectionLayer: true, youtubeMessageId: true, createdAt: true },
  });
  const history = summarizeHistory(existing, {
    indexOf: (id) => parseSimMessageId(id)?.index,
    since: messages[0] ? messages[0].publishedAt.getTime() : now.getTime(),
  });

  const authorIds = [...new Set(messages.map((m) => m.authorId))];
  const reputation = new Map(
    (await prisma.spammerReputation.findMany({ where: { youtubeUserId: { in: authorIds } } })).map((r) => [
      r.youtubeUserId,
      r.violationCount,
    ]),
  );

  // Jendela waktu banjir dilanjutkan dari pesan sebelum batch ini (dibangkitkan ulang dari seed), sehingga hasilnya
  // sama walau batch dipecah berbeda.
  const firstIndex = messages[0]?.index ?? session.processedUntil;
  const warmFrom = Math.max(0, firstIndex - FLOOD_WARMUP_MESSAGES);
  const warmup = Array.from({ length: firstIndex - warmFrom }, (_, i) => provider.messageAt(warmFrom + i)).map((m) => ({
    authorId: m.authorId,
    authorName: m.authorName,
    text: m.text,
    at: m.publishedAt.getTime(),
  }));

  const output = await moderateBatch({ ...(await moderationConfigOf(session)), history, reputation, warmup, messages });
  return commitBatch({ sessionId: session.id, expectedCursor: session.processedUntil, nextCursor, now, output });
}

// ───────────────────────────── Tampilan feed ─────────────────────────────

type LogRow = {
  youtubeMessageId: string;
  action: ModerationAction;
  detectionLayer: DetectionLayer;
  matchedRule: string | null;
  score: number;
  undone: boolean;
  /** Hanya untuk siaran YouTube: hasil pengiriman ke YouTube. */
  actionStatus?: "SIMULATED" | "PENDING" | "APPLIED" | "FAILED" | "SKIPPED";
  actionError?: string | null;
  unbanStatus?: "SIMULATED" | "PENDING" | "APPLIED" | "FAILED" | "SKIPPED" | null;
};

export function toVerdict(log: LogRow): FeedVerdict {
  const verdict: FeedVerdict = {
    action: log.action,
    layer: log.detectionLayer,
    rule: log.matchedRule,
    score: log.score,
    undone: log.undone,
    manual: log.detectionLayer === "MANUAL",
  };
  if (log.actionStatus && log.actionStatus !== "SIMULATED") {
    verdict.delivery = log.actionStatus;
    verdict.deliveryError = log.actionError ?? null;
    verdict.unban = log.unbanStatus && log.unbanStatus !== "SIMULATED" ? log.unbanStatus : null;
  }
  return verdict;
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
