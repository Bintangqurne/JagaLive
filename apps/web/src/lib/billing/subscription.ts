import "server-only";

import { prisma } from "@jagalive/db";
import { addMonths, DEMO_ACCOUNTS, dueQuotaReset, resolveSubscription } from "@jagalive/shared";
import { cache } from "react";

import { generateOrderId, periodEnd } from "./gateway";

/**
 * Menerapkan masa berlaku langganan (aturan murni: @jagalive/shared/subscription).
 * Tanpa cron: dievaluasi saat dibutuhkan (dashboard dimuat, sesi diproses, halaman admin dibuka).
 * Penulisan dijaga `updateMany` bersyarat sehingga dua proses serentak tidak saling menimpa.
 */

type Applied = "none" | "roll-free" | "quota-reset" | "past-due" | "lapse";

export async function syncSubscriptionNow(userId: string, now = new Date()): Promise<Applied> {
  const sub = await prisma.subscription.findUnique({ where: { userId }, include: { plan: true } });
  if (!sub) return "none";

  const change = resolveSubscription(
    { status: sub.status, isFree: sub.plan.priceMonthly === 0, currentPeriodEnd: sub.currentPeriodEnd },
    now,
  );
  if (change.kind === "none") {
    if (sub.plan.priceMonthly === 0) return "none";
    // Paket berbayar: kuota jam live direset tiap bulan walau periodenya setahun atau sudah diperpanjang.
    const nextReset = dueQuotaReset({ quotaResetAt: sub.quotaResetAt, periodStart: sub.currentPeriodStart, periodEnd: sub.currentPeriodEnd }, now);
    if (!nextReset) return "none";
    const done = await prisma.subscription.updateMany({
      where: { id: sub.id, planId: sub.planId, quotaResetAt: sub.quotaResetAt },
      data: { liveSecondsUsed: 0, quotaResetAt: nextReset },
    });
    return done.count > 0 ? "quota-reset" : "none";
  }

  // Hanya berlaku bila langganan belum diubah proses lain sejak dibaca.
  const unchanged = { id: sub.id, currentPeriodEnd: sub.currentPeriodEnd, status: sub.status, planId: sub.planId };

  if (change.kind === "roll-free") {
    const done = await prisma.subscription.updateMany({
      where: unchanged,
      data: { currentPeriodStart: change.periodStart, currentPeriodEnd: change.periodEnd, liveSecondsUsed: 0, quotaResetAt: null, status: "ACTIVE" },
    });
    return done.count > 0 ? "roll-free" : "none";
  }

  if (change.kind === "past-due") {
    const done = await prisma.subscription.updateMany({ where: unchanged, data: { status: "PAST_DUE" } });
    return done.count > 0 ? "past-due" : "none";
  }

  const free = await prisma.plan.findFirst({ where: { priceMonthly: 0, isActive: true }, orderBy: { sortOrder: "asc" } });
  if (!free) return "none";
  const done = await prisma.subscription.updateMany({
    where: unchanged,
    data: {
      planId: free.id,
      status: "ACTIVE",
      billingCycle: "MONTHLY",
      currentPeriodStart: change.periodStart,
      currentPeriodEnd: change.periodEnd,
      liveSecondsUsed: 0,
      quotaResetAt: null,
      lapsedAt: change.lapsedAt,
      lapsedFromPlan: sub.plan.name,
    },
  });
  return done.count > 0 ? "lapse" : "none";
}

/** Versi per-permintaan (di-cache): aman dipanggil dari banyak komponen server pada satu render. */
export const syncSubscription = cache(async (userId: string) => syncSubscriptionNow(userId));

/** Sinkronkan semua langganan yang periodenya sudah lewat (dipanggil halaman admin). */
export async function syncExpiredSubscriptions(now = new Date()): Promise<number> {
  const expired = await prisma.subscription.findMany({
    where: { currentPeriodEnd: { lte: now } },
    select: { userId: true },
    take: 500,
  });
  let changed = 0;
  for (const { userId } of expired) if ((await syncSubscriptionNow(userId, now)) !== "none") changed++;
  return changed;
}

/**
 * Akun demo Raka harus tetap Pro walau demo dibuka berminggu-minggu setelah seed: bila periodenya habis atau
 * ia turun ke Free secara otomatis, diperpanjang lewat pembayaran SIMULASI (transaksi tercatat). Pengguna yang
 * sengaja menurunkan paket ke Free tidak dikembalikan.
 */
export async function renewDemoCreatorIfNeeded(userId: string, now = new Date()): Promise<boolean> {
  if (userId !== DEMO_ACCOUNTS.creator.id) return false;
  const sub = await prisma.subscription.findUnique({ where: { userId }, include: { plan: true } });
  if (!sub) return false;

  const lapsedAutomatically = sub.plan.priceMonthly === 0 && sub.lapsedFromPlan !== null;
  const paidAndExpired = sub.plan.priceMonthly > 0 && sub.currentPeriodEnd.getTime() <= now.getTime();
  if (!lapsedAutomatically && !paidAndExpired) return false;

  const plan = lapsedAutomatically
    ? await prisma.plan.findFirst({ where: { name: sub.lapsedFromPlan!, isActive: true } })
    : sub.plan;
  if (!plan) return false;
  const cycle = lapsedAutomatically ? "MONTHLY" : sub.billingCycle;
  const amount = cycle === "YEARLY" ? plan.priceYearly : plan.priceMonthly;

  await prisma.$transaction([
    prisma.transaction.create({
      data: {
        userId,
        planId: plan.id,
        orderId: generateOrderId(now),
        amount,
        billingCycle: cycle,
        status: "PAID",
        paymentMethod: "QRIS",
        paidAt: now,
      },
    }),
    prisma.subscription.update({
      where: { userId },
      data: {
        planId: plan.id,
        status: "ACTIVE",
        billingCycle: cycle,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd(now, cycle),
        liveSecondsUsed: 0,
        quotaResetAt: addMonths(now, 1),
        lapsedAt: null,
        lapsedFromPlan: null,
      },
    }),
  ]);
  return true;
}
