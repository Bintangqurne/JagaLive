import "server-only";

import { prisma } from "@jagalive/db";
import { PLAN_DEFINITIONS, quotaSeconds, type DetectionLayer, type ModerationAction } from "@jagalive/shared";
import { cache } from "react";

import { syncSubscription } from "@/lib/billing/subscription";

import { dayKey, formatShortDate } from "./format";

/** Query baca untuk dashboard kreator. Semua hasil berupa data biasa (tanggal sebagai ISO string). */

const FREE_PLAN = PLAN_DEFINITIONS[0]!;
const DAY_MS = 86_400_000;

// ───────────────────────────── Konteks kreator ─────────────────────────────

export interface QuotaInfo {
  planName: string;
  /** Paket berbayar (bukan Free). */
  isPaid: boolean;
  status: string;
  cycle: "MONTHLY" | "YEARLY";
  periodStart: string | null;
  periodEnd: string | null;
  usedSeconds: number;
  /** null = tanpa batas */
  totalSeconds: number | null;
  /** Fitur paket, untuk ditampilkan di Billing. */
  features: { aiDetection: boolean; analytics: boolean; maxChannels: number; logRetentionDays: number; donationFeePercent: number };
}

export const getQuota = cache(async (userId: string): Promise<QuotaInfo> => {
  // Pastikan periode yang sudah lewat diperbarui (kuota direset / paket menunggak) sebelum dibaca.
  await syncSubscription(userId);
  const subscription = await prisma.subscription.findUnique({ where: { userId }, include: { plan: true } });
  const plan = subscription?.plan ?? FREE_PLAN;
  return {
    planName: plan.name,
    isPaid: plan.priceMonthly > 0,
    status: subscription?.status ?? "ACTIVE",
    cycle: subscription?.billingCycle ?? "MONTHLY",
    periodStart: subscription?.currentPeriodStart.toISOString() ?? null,
    periodEnd: subscription?.currentPeriodEnd.toISOString() ?? null,
    usedSeconds: subscription?.liveSecondsUsed ?? 0,
    totalSeconds: quotaSeconds(plan.liveHoursQuota),
    features: {
      aiDetection: plan.aiDetection,
      analytics: plan.analytics,
      maxChannels: plan.maxChannels,
      logRetentionDays: plan.logRetentionDays,
      donationFeePercent: plan.donationFeePercent,
    },
  };
});

export const getChannel = cache(async (userId: string) =>
  prisma.channel.findFirst({ where: { userId }, orderBy: { createdAt: "asc" } }),
);

// ───────────────────────────── Ringkasan ─────────────────────────────

export interface SessionSummary {
  id: string;
  title: string;
  startedAt: string;
  endedAt: string | null;
  status: "ACTIVE" | "ENDED";
  isSimulated: boolean;
  /** Alasan sesi berakhir (lihat END_REASON_LABEL), null bila masih berjalan atau tidak tercatat. */
  endReason: string | null;
  durationSeconds: number;
  messagesChecked: number;
  spamDeleted: number;
  usersTimedOut: number;
  usersBanned: number;
}

type SessionRow = Awaited<ReturnType<typeof prisma.liveSession.findMany>>[number];

function toSummary(s: SessionRow, now = new Date()): SessionSummary {
  const end = s.endedAt ?? now;
  return {
    id: s.id,
    title: s.title ?? "Sesi live",
    startedAt: s.startedAt.toISOString(),
    endedAt: s.endedAt?.toISOString() ?? null,
    endReason: s.endReason,
    status: s.status,
    isSimulated: s.isSimulated,
    durationSeconds: Math.max(0, Math.floor((end.getTime() - s.startedAt.getTime()) / 1000)),
    messagesChecked: s.messagesChecked,
    spamDeleted: s.spamDeleted,
    usersTimedOut: s.usersTimedOut,
    usersBanned: s.usersBanned,
  };
}

export interface PeriodTotals {
  sessions: number;
  messages: number;
  spam: number;
  timeouts: number;
  bans: number;
}

function totals(rows: SessionRow[]): PeriodTotals {
  return rows.reduce<PeriodTotals>(
    (t, s) => ({
      sessions: t.sessions + 1,
      messages: t.messages + s.messagesChecked,
      spam: t.spam + s.spamDeleted,
      timeouts: t.timeouts + s.usersTimedOut,
      bans: t.bans + s.usersBanned,
    }),
    { sessions: 0, messages: 0, spam: 0, timeouts: 0, bans: 0 },
  );
}

export interface DailyPoint {
  date: string;
  label: string;
  spam: number;
  messages: number;
}

export interface Overview {
  current: PeriodTotals;
  previous: PeriodTotals;
  daily: DailyPoint[];
  recent: SessionSummary[];
  activeSessionId: string | null;
  pendingReports: number;
}

/** Statistik 30 hari terakhir (dibanding 30 hari sebelumnya), tren harian 14 hari, dan sesi terbaru. */
export async function getOverview(userId: string, now = new Date()): Promise<Overview> {
  const since = new Date(now.getTime() - 60 * DAY_MS);
  const rows = await prisma.liveSession.findMany({
    where: { channel: { userId }, startedAt: { gte: since } },
    orderBy: { startedAt: "desc" },
  });
  const cut = now.getTime() - 30 * DAY_MS;
  const current = rows.filter((s) => s.startedAt.getTime() >= cut);
  const previous = rows.filter((s) => s.startedAt.getTime() < cut);

  const days = Array.from({ length: 14 }, (_, i) => new Date(now.getTime() - (13 - i) * DAY_MS));
  const byDay = new Map<string, DailyPoint>(
    days.map((d) => [dayKey(d), { date: dayKey(d), label: formatShortDate(d), spam: 0, messages: 0 }]),
  );
  for (const s of rows) {
    const point = byDay.get(dayKey(s.startedAt));
    if (point) {
      point.spam += s.spamDeleted;
      point.messages += s.messagesChecked;
    }
  }

  const [recentRows, pendingReports] = await Promise.all([
    prisma.liveSession.findMany({ where: { channel: { userId } }, orderBy: { startedAt: "desc" }, take: 5 }),
    prisma.moderationLog.count({ where: { fpStatus: "PENDING", session: { channel: { userId } } } }),
  ]);

  return {
    current: totals(current),
    previous: totals(previous),
    daily: [...byDay.values()],
    recent: recentRows.map((s) => toSummary(s, now)),
    activeSessionId: recentRows.find((s) => s.status === "ACTIVE")?.id ?? null,
    pendingReports,
  };
}

// ───────────────────────────── Sesi ─────────────────────────────

export async function getSessions(userId: string): Promise<SessionSummary[]> {
  const rows = await prisma.liveSession.findMany({
    where: { channel: { userId } },
    orderBy: { startedAt: "desc" },
    take: 200,
  });
  const now = new Date();
  return rows.map((s) => toSummary(s, now));
}

export interface MinuteBucket {
  label: string;
  /** Pesan yang terdeteksi spam (apa pun tindakannya). */
  detected: number;
  /** Yang benar-benar dihapus (tidak di-undo, bukan FLAG). */
  removed: number;
}

export interface PatternCount {
  pattern: string;
  layer: DetectionLayer;
  count: number;
}

export interface SessionDetail {
  session: SessionSummary;
  buckets: MinuteBucket[];
  bucketMinutes: number;
  patterns: PatternCount[];
  layers: { layer: DetectionLayer; count: number }[];
  offenders: { authorName: string; count: number; strongest: ModerationAction }[];
  totalDetected: number;
  falsePositives: number;
  /** Log sesi ini yang disembunyikan karena melewati masa simpan paket. */
  hiddenByRetention: number;
  /** Sesi YouTube sungguhan (worker): hasil pengiriman tindakan ke YouTube. null untuk Live Simulasi. */
  youtube: {
    videoId: string;
    applied: number;
    failed: number;
    skipped: number;
    pending: number;
    failures: { authorName: string; message: string; error: string }[];
  } | null;
}

const SEVERITY: Record<ModerationAction, number> = { FLAG: 0, DELETE: 1, TIMEOUT: 2, BAN: 3 };

export async function getSessionDetail(
  userId: string,
  sessionId: string,
  retentionCutoff: Date,
): Promise<SessionDetail | null> {
  const session = await prisma.liveSession.findFirst({ where: { id: sessionId, channel: { userId } } });
  if (!session) return null;
  const [logs, hiddenByRetention] = await Promise.all([
    prisma.moderationLog.findMany({
      where: { sessionId, createdAt: { gte: retentionCutoff } },
      select: {
        authorName: true,
        message: true,
        detectionLayer: true,
        matchedRule: true,
        action: true,
        undone: true,
        createdAt: true,
        fpStatus: true,
        actionStatus: true,
        actionError: true,
      },
    }),
    prisma.moderationLog.count({ where: { sessionId, createdAt: { lt: retentionCutoff } } }),
  ]);

  const summary = toSummary(session);
  const minutes = Math.max(1, Math.ceil(summary.durationSeconds / 60));
  // Sesi panjang dikelompokkan per 5 menit supaya batang grafik tetap terbaca.
  const bucketMinutes = minutes > 45 ? 5 : 1;
  const count = Math.ceil(minutes / bucketMinutes);
  const buckets: MinuteBucket[] = Array.from({ length: count }, (_, i) => ({
    label: bucketMinutes === 1 ? `Mnt ${i + 1}` : `Mnt ${i * bucketMinutes + 1}–${(i + 1) * bucketMinutes}`,
    detected: 0,
    removed: 0,
  }));
  const patternMap = new Map<string, PatternCount>();
  const layerMap = new Map<DetectionLayer, number>();
  const offenderMap = new Map<string, { count: number; strongest: ModerationAction }>();

  for (const log of logs) {
    const offset = Math.floor((log.createdAt.getTime() - session.startedAt.getTime()) / 60_000 / bucketMinutes);
    const bucket = buckets[Math.min(Math.max(offset, 0), count - 1)]!;
    bucket.detected++;
    if (!log.undone && log.action !== "FLAG") bucket.removed++;

    if (log.matchedRule) {
      const key = `${log.detectionLayer}:${log.matchedRule}`;
      const entry = patternMap.get(key) ?? { pattern: log.matchedRule, layer: log.detectionLayer, count: 0 };
      entry.count++;
      patternMap.set(key, entry);
    }
    layerMap.set(log.detectionLayer, (layerMap.get(log.detectionLayer) ?? 0) + 1);

    const offender = offenderMap.get(log.authorName) ?? { count: 0, strongest: log.action };
    offender.count++;
    if (SEVERITY[log.action] > SEVERITY[offender.strongest]) offender.strongest = log.action;
    offenderMap.set(log.authorName, offender);
  }

  return {
    session: summary,
    buckets,
    bucketMinutes,
    patterns: [...patternMap.values()].sort((a, b) => b.count - a.count).slice(0, 8),
    layers: [...layerMap.entries()].map(([layer, n]) => ({ layer, count: n })).sort((a, b) => b.count - a.count),
    offenders: [...offenderMap.entries()]
      .map(([authorName, v]) => ({ authorName, ...v }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
    totalDetected: logs.length,
    falsePositives: logs.filter((l) => l.fpStatus !== "NONE").length,
    hiddenByRetention,
    youtube: session.isSimulated
      ? null
      : {
          videoId: session.youtubeVideoId,
          applied: logs.filter((l) => l.actionStatus === "APPLIED").length,
          failed: logs.filter((l) => l.actionStatus === "FAILED").length,
          skipped: logs.filter((l) => l.actionStatus === "SKIPPED").length,
          pending: logs.filter((l) => l.actionStatus === "PENDING").length,
          failures: logs
            .filter((l) => l.actionStatus === "FAILED")
            .slice(-5)
            .map((l) => ({ authorName: l.authorName, message: l.message, error: l.actionError ?? "Tanpa keterangan" })),
        },
  };
}

// ───────────────────────────── Log ─────────────────────────────

export interface LogRow {
  id: string;
  createdAt: string;
  sessionId: string;
  sessionTitle: string;
  authorName: string;
  message: string;
  layer: DetectionLayer;
  rule: string | null;
  score: number;
  action: ModerationAction;
  undone: boolean;
  fpStatus: "NONE" | "PENDING" | "APPROVED" | "REJECTED";
  /** Hasil pengiriman tindakan ke YouTube (sesi worker); SIMULATED untuk Live Simulasi. */
  actionStatus: "SIMULATED" | "PENDING" | "APPLIED" | "FAILED" | "SKIPPED";
  actionError: string | null;
  /** Pencabutan timeout/ban di YouTube setelah Undo; null bila tidak ada yang perlu dicabut. */
  unbanStatus: "SIMULATED" | "PENDING" | "APPLIED" | "FAILED" | "SKIPPED" | null;
  unbanError: string | null;
}

export const LOG_LIMIT = 1000;

export async function getLogs(
  userId: string,
  retentionCutoff: Date,
  sessionId?: string,
): Promise<{ rows: LogRow[]; truncated: boolean; hiddenByRetention: number }> {
  const owned = { session: { channel: { userId } }, ...(sessionId ? { sessionId } : {}) };
  const [logs, hiddenByRetention] = await Promise.all([
    prisma.moderationLog.findMany({
      where: { ...owned, createdAt: { gte: retentionCutoff } },
      orderBy: { createdAt: "desc" },
      take: LOG_LIMIT + 1,
      include: { session: { select: { title: true, startedAt: true } } },
    }),
    prisma.moderationLog.count({ where: { ...owned, createdAt: { lt: retentionCutoff } } }),
  ]);
  return {
    truncated: logs.length > LOG_LIMIT,
    hiddenByRetention,
    rows: logs.slice(0, LOG_LIMIT).map((l) => ({
      id: l.id,
      createdAt: l.createdAt.toISOString(),
      sessionId: l.sessionId,
      sessionTitle: `${l.session.title ?? "Sesi live"} · ${formatShortDate(l.session.startedAt)}`,
      authorName: l.authorName,
      message: l.message,
      layer: l.detectionLayer,
      rule: l.matchedRule,
      score: l.score,
      action: l.action,
      undone: l.undone,
      fpStatus: l.fpStatus,
      actionStatus: l.actionStatus,
      actionError: l.actionError,
      unbanStatus: l.unbanStatus,
      unbanError: l.unbanError,
    })),
  };
}

// ───────────────────────────── Pengaturan & billing ─────────────────────────────

export async function getModerationConfig(userId: string) {
  const channel = await prisma.channel.findFirst({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: {
      settings: true,
      wordLists: { orderBy: { createdAt: "asc" } },
      whitelistedUsers: { orderBy: { displayName: "asc" } },
    },
  });
  return channel;
}

export async function getBillingData(userId: string) {
  const [plans, transactions] = await Promise.all([
    prisma.plan.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    prisma.transaction.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { plan: { select: { name: true } } },
    }),
  ]);
  return { plans, transactions };
}

/** Apakah channel pengguna sedang live (dipantau)? Dipakai untuk menyalakan pembaruan otomatis di log/analitik. */
export async function hasActiveSession(userId: string): Promise<boolean> {
  const session = await prisma.liveSession.findFirst({ where: { channel: { userId }, status: "ACTIVE" }, select: { id: true } });
  return session !== null;
}
