import "server-only";

import { prisma } from "@jagalive/db";

import { computeBalance, DEFAULT_FEE_PERCENT, platformFeeFor, type Balance } from "./balance";

/** Hitung saldo dari database (donasi lunas sungguhan + penarikan). Boleh dipanggil di dalam transaksi. */
export async function loadBalance(userId: string, db: Pick<typeof prisma, "donation" | "payout"> = prisma): Promise<Balance> {
  const paid = { recipientId: userId, status: "PAID" as const, isTest: false };
  const [all, unpriced, payouts] = await Promise.all([
    db.donation.aggregate({ where: paid, _sum: { amount: true, platformFee: true } }),
    // Donasi tanpa biaya tercatat (seharusnya tidak ada setelah migrasi) memakai tarif bawaan.
    db.donation.aggregate({ where: { ...paid, platformFee: null }, _sum: { amount: true } }),
    db.payout.groupBy({ by: ["status"], where: { userId, status: { in: ["REQUESTED", "COMPLETED"] } }, _sum: { amount: true } }),
  ]);
  const sumOf = (status: "REQUESTED" | "COMPLETED") => payouts.find((p) => p.status === status)?._sum.amount ?? 0;
  const fee = (all._sum.platformFee ?? 0) + platformFeeFor(unpriced._sum.amount ?? 0, DEFAULT_FEE_PERCENT);
  return computeBalance(all._sum.amount ?? 0, fee, sumOf("COMPLETED"), sumOf("REQUESTED"));
}
