import "server-only";

import { prisma } from "@jagalive/db";

import { computeBalance, type Balance } from "./balance";

/** Hitung saldo dari database (donasi lunas sungguhan + penarikan). Boleh dipanggil di dalam transaksi. */
export async function loadBalance(userId: string, db: Pick<typeof prisma, "donation" | "payout"> = prisma): Promise<Balance> {
  const [gross, payouts] = await Promise.all([
    db.donation.aggregate({ where: { recipientId: userId, status: "PAID", isTest: false }, _sum: { amount: true } }),
    db.payout.groupBy({ by: ["status"], where: { userId, status: { in: ["REQUESTED", "COMPLETED"] } }, _sum: { amount: true } }),
  ]);
  const sumOf = (status: "REQUESTED" | "COMPLETED") => payouts.find((p) => p.status === status)?._sum.amount ?? 0;
  return computeBalance(gross._sum.amount ?? 0, sumOf("COMPLETED"), sumOf("REQUESTED"));
}
