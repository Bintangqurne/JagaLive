import "server-only";

import { analyze } from "@jagalive/detection";
import { prisma, type Prisma } from "@jagalive/db";
import { computeSessionStats, type ModerationAction } from "@jagalive/shared";

import { toVerdict } from "./engine";
import type { FeedItem, FeedVerdict, ManualActionKind } from "./types";

/**
 * Siaran YouTube sungguhan di dashboard. Worker (apps/worker) menulis chat terbaru ke LiveChatMessage dan vonisnya ke
 * ModerationLog; dashboard membaca keduanya dan mengirim perintah balik lewat database: aksi manual = log PENDING,
 * Undo = unbanStatus PENDING, Mulai pantau = LiveSession aktif baru, Berhenti = sesi ditutup. Worker memeriksa perintah
 * tiap detik, jadi tindakan dari dashboard sampai ke YouTube dalam ±1–2 detik selama worker berjalan.
 */

/** Worker dianggap offline bila detaknya lebih tua dari ini. */
export const WORKER_ONLINE_MS = 60_000;

const SEVERITY: Record<ModerationAction, number> = { FLAG: 0, DELETE: 1, TIMEOUT: 2, BAN: 3 };

const logSelect = {
  youtubeMessageId: true,
  action: true,
  detectionLayer: true,
  matchedRule: true,
  score: true,
  undone: true,
  actionStatus: true,
  actionError: true,
  unbanStatus: true,
} satisfies Prisma.ModerationLogSelect;

const feedSelect = {
  id: true,
  youtubeMessageId: true,
  authorId: true,
  authorName: true,
  text: true,
  authorRole: true,
  publishedAt: true,
} satisfies Prisma.LiveChatMessageSelect;

type FeedRow = Prisma.LiveChatMessageGetPayload<{ select: typeof feedSelect }>;

async function withVerdicts(sessionId: string, rows: readonly FeedRow[]): Promise<FeedItem[]> {
  if (rows.length === 0) return [];
  const logs = await prisma.moderationLog.findMany({
    where: { sessionId, youtubeMessageId: { in: rows.map((row) => row.youtubeMessageId) } },
    select: logSelect,
  });
  const byId = new Map(logs.map((log) => [log.youtubeMessageId, log]));
  return rows.map((row) => {
    const log = byId.get(row.youtubeMessageId);
    return {
      index: row.id,
      id: row.youtubeMessageId,
      authorId: row.authorId,
      authorName: row.authorName,
      text: row.text,
      at: row.publishedAt.toISOString(),
      verdict: log ? toVerdict(log) : null,
      role: row.authorRole === "owner" || row.authorRole === "moderator" ? row.authorRole : null,
    };
  });
}

/** Pesan feed setelah `afterId` (urut naik), atau `last` pesan terbaru bila `afterId` tidak diberikan. */
export async function youtubeFeedItems(sessionId: string, options: { afterId?: number; last?: number; limit?: number }): Promise<FeedItem[]> {
  const rows =
    options.afterId !== undefined
      ? await prisma.liveChatMessage.findMany({
          where: { sessionId, id: { gt: options.afterId } },
          orderBy: { id: "asc" },
          take: options.limit ?? 200,
          select: feedSelect,
        })
      : (await prisma.liveChatMessage.findMany({ where: { sessionId }, orderBy: { id: "desc" }, take: options.last ?? 100, select: feedSelect })).reverse();
  return withVerdicts(sessionId, rows);
}

/** Vonis terbaru untuk pesan-pesan terakhir di feed (status pengiriman ke YouTube berubah setelah pesan tampil). */
export async function recentYoutubeVerdicts(sessionId: string, count = 100): Promise<Record<string, FeedVerdict>> {
  const recent = await prisma.liveChatMessage.findMany({
    where: { sessionId },
    orderBy: { id: "desc" },
    take: count,
    select: { youtubeMessageId: true },
  });
  if (recent.length === 0) return {};
  const logs = await prisma.moderationLog.findMany({
    where: { sessionId, youtubeMessageId: { in: recent.map((row) => row.youtubeMessageId) } },
    select: logSelect,
  });
  return Object.fromEntries(logs.map((log) => [log.youtubeMessageId, toVerdict(log)]));
}

/**
 * Kolom yang membuat worker mencabut timeout/ban di YouTube saat tindakan dibatalkan. Pesan yang sudah dihapus tidak
 * bisa dikembalikan (YouTube tidak menyediakannya), jadi hanya timeout dan ban yang dicabut.
 */
export function unbanOnUndo(log: { action: ModerationAction; actionStatus: string }): Prisma.ModerationLogUpdateInput {
  return (log.action === "TIMEOUT" || log.action === "BAN") && log.actionStatus === "APPLIED" ? { unbanStatus: "PENDING", unbanError: null } : {};
}

/**
 * Aksi manual kreator pada pesan siaran YouTube. Tindakan dicatat dengan status PENDING lalu dijalankan worker;
 * "tandai bukan spam" membatalkan tindakan, melaporkannya sebagai salah deteksi, dan mencabut timeout/ban di YouTube.
 */
export async function applyYoutubeManualAction(
  session: { id: string; status: "ACTIVE" | "ENDED" },
  messageId: string,
  kind: ManualActionKind,
): Promise<{ ok: true; item: FeedItem } | { ok: false; error: string }> {
  if (session.status !== "ACTIVE") return { ok: false, error: "Sesi sudah berakhir." };
  const key = { sessionId_youtubeMessageId: { sessionId: session.id, youtubeMessageId: messageId } };
  const message = await prisma.liveChatMessage.findUnique({ where: key, select: feedSelect });
  if (!message) return { ok: false, error: "Pesan tidak ditemukan di sesi ini." };
  if (message.authorRole) return { ok: false, error: "Pesan pemilik channel atau moderator tidak bisa ditindak." };

  const existing = await prisma.moderationLog.findUnique({ where: key });
  if (kind === "NOT_SPAM") {
    if (!existing || existing.undone) return { ok: false, error: "Pesan ini tidak sedang ditindak." };
    await prisma.moderationLog.update({
      where: { id: existing.id },
      data: { undone: true, fpStatus: existing.detectionLayer === "MANUAL" ? "NONE" : "PENDING", ...unbanOnUndo(existing) },
    });
  } else if (existing) {
    const target = kind as ModerationAction;
    if (!existing.undone && SEVERITY[existing.action] >= SEVERITY[target]) {
      return { ok: false, error: "Pesan ini sudah ditindak sama atau lebih berat." };
    }
    await prisma.moderationLog.update({
      where: { id: existing.id },
      data: { action: target, undone: false, actionStatus: "PENDING", actionError: null, unbanStatus: null, unbanError: null },
    });
  } else {
    await prisma.moderationLog.create({
      data: {
        sessionId: session.id,
        youtubeMessageId: message.youtubeMessageId,
        authorId: message.authorId,
        authorName: message.authorName,
        message: message.text,
        normalizedMessage: analyze(message.text, { sensitivity: "NORMAL" }).normalized,
        detectionLayer: "MANUAL",
        matchedRule: "manual: ditindak kreator",
        score: 1,
        action: kind as ModerationAction,
        actionStatus: "PENDING",
        createdAt: message.publishedAt,
      },
    });
  }

  // Statistik sesi dihitung ulang dari log supaya selalu konsisten.
  const logs = await prisma.moderationLog.findMany({ where: { sessionId: session.id }, select: { action: true, undone: true } });
  await prisma.liveSession.update({ where: { id: session.id }, data: computeSessionStats(logs) });
  const [item] = await withVerdicts(session.id, [message]);
  return { ok: true, item: item! };
}

// ───────────────────────────── Status bot ─────────────────────────────

export interface BotStatus {
  /** Worker berjalan dan detaknya baru. */
  online: boolean;
  state: "WAITING" | "MONITORING" | "PAUSED" | "ERROR" | "OFFLINE" | "NEVER";
  detail: string | null;
  /** Siaran yang sedang live (dipantau atau tidak). */
  title: string | null;
  videoId: string | null;
  quotaUsed: number;
  quotaBudget: number;
  /** Detik sejak detak terakhir; null bila worker belum pernah berjalan. */
  secondsSinceSeen: number | null;
  /** Ada siaran live yang bisa mulai dipantau lewat tombol "Mulai pantau". */
  canStart: boolean;
  /** Saklar bot di dashboard. Mati: worker tidak memanggil YouTube API sama sekali. */
  enabled: boolean;
  /** Saklar bisa diubah (channel terhubung). */
  canToggle: boolean;
}

/** Kuota YouTube direset tengah malam waktu Pasifik; angka dari detak hari sebelumnya sudah tidak berlaku. */
const pacificDay = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(date);

export async function getBotStatus(userId: string, now = new Date()): Promise<BotStatus> {
  const channel = await prisma.channel.findFirst({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: { connectionStatus: true, botEnabled: true, heartbeat: true },
  });
  const enabled = channel?.botEnabled ?? false;
  const canToggle = channel?.connectionStatus === "CONNECTED";
  const beat = channel?.heartbeat;
  if (!beat) {
    return { online: false, state: "NEVER", detail: null, title: null, videoId: null, quotaUsed: 0, quotaBudget: 10_000, secondsSinceSeen: null, canStart: false, enabled, canToggle };
  }
  const secondsSinceSeen = Math.max(0, Math.round((now.getTime() - beat.lastSeenAt.getTime()) / 1000));
  const online = beat.state !== "OFFLINE" && beat.state !== "ERROR" && secondsSinceSeen * 1000 <= WORKER_ONLINE_MS;
  return {
    online,
    state: online || beat.state === "ERROR" ? beat.state : "OFFLINE",
    detail: beat.detail,
    title: beat.title,
    videoId: beat.videoId,
    quotaUsed: pacificDay(beat.lastSeenAt) === pacificDay(now) ? beat.quotaUsed : 0,
    quotaBudget: beat.quotaBudget,
    secondsSinceSeen,
    canStart: enabled && online && beat.state === "PAUSED" && beat.liveChatId !== null && channel.connectionStatus === "CONNECTED",
    enabled,
    canToggle,
  };
}
