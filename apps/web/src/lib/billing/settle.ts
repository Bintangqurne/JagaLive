import "server-only";

import { prisma } from "@jagalive/db";
import { addMonths, paidPeriod } from "@jagalive/shared";

import { applyPaidDonation, failDonation } from "@/lib/donations/settle";

import { getTransactionStatus, mapStatus, midtransConfig, type PaymentOutcome } from "./midtrans";

export interface SettleResult {
  outcome: PaymentOutcome;
  /** true bila panggilan ini yang mengubah status (bukan pemanggilan ulang). */
  applied: boolean;
}

/** Status yang masih bisa menjadi lunas. */
const canBePaid = (status: string): boolean => status === "PENDING" || status === "FAILED";

interface PaidInfo {
  paymentType?: string;
}

/**
 * Tandai transaksi paket LUNAS dan aktifkan langganannya. Idempoten: hanya satu pemanggil yang berhasil mengubahnya
 * menjadi PAID (webhook dan konfirmasi dari browser bisa datang bersamaan). Order yang sempat GAGAL tetap bisa lunas:
 * di Midtrans, kartu yang ditolak boleh dilanjutkan dengan metode lain pada nomor order yang sama.
 * Mengembalikan null bila nomor order tidak dikenal.
 */
export async function applyPaidTransaction(orderId: string, info: PaidInfo = {}, now = new Date()): Promise<SettleResult | null> {
  const tx = await prisma.transaction.findUnique({ where: { orderId } });
  if (!tx) return null;
  if (!canBePaid(tx.status)) return { outcome: tx.status === "PAID" ? "PAID" : "FAILED", applied: false };

  const applied = await prisma.$transaction(async (db) => {
    const claimed = await db.transaction.updateMany({
      where: { id: tx.id, status: { in: ["PENDING", "FAILED"] } },
      data: { status: "PAID", paidAt: now, snapToken: null, ...(info.paymentType ? { paymentMethod: info.paymentType } : {}) },
    });
    if (claimed.count === 0) return false;
    const current = await db.subscription.findUnique({
      where: { userId: tx.userId },
      select: { planId: true, status: true, currentPeriodStart: true, currentPeriodEnd: true },
    });
    const next = paidPeriod(
      {
        current: current && {
          samePlan: current.planId === tx.planId,
          status: current.status,
          start: current.currentPeriodStart,
          end: current.currentPeriodEnd,
        },
        cycle: tx.billingCycle,
      },
      now,
    );
    const period = {
      status: "ACTIVE" as const,
      billingCycle: tx.billingCycle,
      currentPeriodStart: next.start,
      currentPeriodEnd: next.end,
      liveSecondsUsed: 0,
      quotaResetAt: addMonths(now, 1),
      lapsedAt: null,
      lapsedFromPlan: null,
    };
    await db.subscription.upsert({
      where: { userId: tx.userId },
      create: { userId: tx.userId, planId: tx.planId, ...period },
      update: { planId: tx.planId, ...period },
    });
    return true;
  });
  return { outcome: "PAID", applied };
}

/** Tandai transaksi paket GAGAL (kedaluwarsa, ditolak, dibatalkan). Hanya dari PENDING. */
export async function failTransaction(orderId: string): Promise<SettleResult | null> {
  const tx = await prisma.transaction.findUnique({ where: { orderId } });
  if (!tx) return null;
  if (tx.status !== "PENDING") return { outcome: tx.status === "PAID" ? "PAID" : "FAILED", applied: false };
  const claimed = await prisma.transaction.updateMany({ where: { id: tx.id, status: "PENDING" }, data: { status: "FAILED" } });
  return { outcome: "FAILED", applied: claimed.count > 0 };
}

export type SettleError = "unknown-order" | "amount-mismatch" | "gateway";

/** Awalan nomor order donasi (paket memakai JL-). */
export const DONATION_ORDER_PREFIX = "DN-";

/**
 * Cocokkan satu order (paket atau donasi, dibedakan dari awalan nomor order) dengan status terbaru di Midtrans lalu
 * terapkan. Dipakai webhook dan konfirmasi dari browser. Jumlah dari Midtrans harus sama dengan yang tersimpan di
 * database; bila beda, tidak diterapkan.
 */
export async function settleOrder(orderId: string): Promise<SettleResult | { error: SettleError }> {
  const config = midtransConfig();
  if (!config) return { error: "gateway" };
  const isDonation = orderId.startsWith(DONATION_ORDER_PREFIX);
  const record = isDonation
    ? await prisma.donation.findUnique({ where: { orderId }, select: { amount: true } })
    : await prisma.transaction.findUnique({ where: { orderId }, select: { amount: true } });
  if (!record) return { error: "unknown-order" };

  let status;
  try {
    status = await getTransactionStatus(config, orderId);
  } catch {
    return { error: "gateway" };
  }
  const outcome = mapStatus(status.transactionStatus, status.fraudStatus);
  if (outcome === "PAID") {
    if (status.grossAmount !== record.amount) return { error: "amount-mismatch" };
    const applied = isDonation
      ? await applyPaidDonation(orderId, status.paymentType)
      : await applyPaidTransaction(orderId, { paymentType: status.paymentType });
    return applied ?? { error: "unknown-order" };
  }
  if (outcome === "FAILED") return (isDonation ? await failDonation(orderId) : await failTransaction(orderId)) ?? { error: "unknown-order" };
  return { outcome: "PENDING", applied: false };
}
