import "server-only";

import { prisma } from "@jagalive/db";
import { cache } from "react";

import type { HeaderNotification } from "@/components/layout/header-notifications";
import type { CurrentUser } from "@/lib/auth/dal";
import { getQuota } from "@/lib/dashboard/queries";

import {
  buildAdminNotifications,
  buildCreatorNotifications,
  formatRelativeTime,
  type NotificationItem,
} from "./notifications-core";

const DAY_MS = 86_400_000;

const toHeader = (items: NotificationItem[], now: Date): HeaderNotification[] =>
  items.map((n) => ({ id: n.id, title: n.title, description: n.description, time: formatRelativeTime(n.at, now), read: n.read, href: n.href }));

async function creatorNotifications(userId: string, seenAt: Date | null, now: Date): Promise<NotificationItem[]> {
  const [quota, sessions, reports, sub] = await Promise.all([
    getQuota(userId),
    prisma.liveSession.findMany({
      where: { status: "ENDED", endedAt: { not: null }, channel: { userId } },
      orderBy: { endedAt: "desc" },
      take: 3,
      select: { id: true, title: true, endedAt: true, spamDeleted: true, usersBanned: true },
    }),
    prisma.moderationLog.findMany({
      where: { fpReviewedAt: { not: null }, fpStatus: { in: ["APPROVED", "REJECTED"] }, session: { channel: { userId } } },
      orderBy: { fpReviewedAt: "desc" },
      take: 3,
      select: { id: true, message: true, fpStatus: true, fpReviewedAt: true },
    }),
    prisma.subscription.findUnique({ where: { userId }, select: { lapsedAt: true, lapsedFromPlan: true } }),
  ]);

  return buildCreatorNotifications(
    {
      subscription: {
        planName: quota.planName,
        status: quota.status as "TRIAL" | "ACTIVE" | "PAST_DUE" | "CANCELED",
        isFree: quota.planName === "Free",
        periodEnd: new Date(quota.periodEnd ?? now),
        lapsedAt: sub?.lapsedAt ?? null,
        lapsedFromPlan: sub?.lapsedFromPlan ?? null,
        usedSeconds: quota.usedSeconds,
        totalSeconds: quota.totalSeconds,
      },
      recentSessions: sessions.map((s) => ({
        id: s.id,
        title: s.title ?? "Sesi live",
        endedAt: s.endedAt!,
        spamDeleted: s.spamDeleted,
        usersBanned: s.usersBanned,
      })),
      reviewedReports: reports.map((r) => ({
        id: r.id,
        message: r.message,
        status: r.fpStatus as "APPROVED" | "REJECTED",
        reviewedAt: r.fpReviewedAt!,
      })),
    },
    seenAt,
    now,
  );
}

async function adminNotifications(seenAt: Date | null, now: Date): Promise<NotificationItem[]> {
  const since30 = new Date(now.getTime() - 30 * DAY_MS);
  const [reports, pastDue, failed] = await Promise.all([
    prisma.moderationLog.aggregate({ where: { fpStatus: "PENDING" }, _count: true, _max: { createdAt: true } }),
    prisma.subscription.aggregate({ where: { status: "PAST_DUE" }, _count: true, _max: { currentPeriodEnd: true } }),
    prisma.transaction.aggregate({ where: { status: "FAILED", createdAt: { gte: since30 } }, _count: true, _max: { createdAt: true } }),
  ]);
  return buildAdminNotifications(
    {
      pendingReports: { count: reports._count, latestAt: reports._max.createdAt },
      pastDue: { count: pastDue._count, latestPeriodEnd: pastDue._max.currentPeriodEnd },
      failedTransactions: { count: failed._count, latestAt: failed._max.createdAt },
    },
    seenAt,
    now,
  );
}

/** Notifikasi untuk header, sesuai peran pengguna (diturunkan dari data nyata, bukan data contoh). */
export const getHeaderNotifications = cache(async (user: CurrentUser): Promise<HeaderNotification[]> => {
  const now = new Date();
  const row = await prisma.user.findUnique({ where: { id: user.id }, select: { notificationsSeenAt: true } });
  const seenAt = row?.notificationsSeenAt ?? null;
  const items = user.role === "ADMIN" ? await adminNotifications(seenAt, now) : await creatorNotifications(user.id, seenAt, now);
  return toHeader(items, now);
});
