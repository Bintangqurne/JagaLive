import "server-only";

import { prisma } from "@jagalive/db";

import { aggregateAnalytics, type AnalyticsData } from "./analytics-core";

/** Batas baris yang dibaca untuk agregasi (30 hari terakhir) agar halaman tetap cepat. */
const MAX_ROWS = 20_000;

export async function getAnalytics(userId: string, retentionCutoff: Date, now = new Date()): Promise<AnalyticsData> {
  const days = 30;
  const since = new Date(Math.max(now.getTime() - days * 86_400_000, retentionCutoff.getTime()));
  const logs = await prisma.moderationLog.findMany({
    where: { session: { channel: { userId } }, createdAt: { gte: since } },
    select: { createdAt: true, sessionId: true, authorName: true, detectionLayer: true, matchedRule: true, action: true, undone: true, fpStatus: true },
    orderBy: { createdAt: "desc" },
    take: MAX_ROWS,
  });
  return aggregateAnalytics(
    logs.map((l) => ({
      createdAt: l.createdAt,
      sessionId: l.sessionId,
      authorName: l.authorName,
      layer: l.detectionLayer,
      rule: l.matchedRule,
      action: l.action,
      undone: l.undone,
      fpStatus: l.fpStatus,
    })),
    now,
    days,
  );
}
