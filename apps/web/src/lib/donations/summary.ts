import "server-only";

import { prisma } from "@jagalive/db";

import { periodStart, PERIODS, type Period } from "./period";
import { leaderboard, type LeaderboardEntry } from "./stats";

export interface DonationSummary {
  /** Total rupiah hari ini (WIB). */
  today: number;
  /** Total rupiah bulan ini (WIB). */
  month: number;
  /** Jumlah donasi bulan ini. */
  monthCount: number;
  /** Donatur berbeda bulan ini (menurut nama). */
  monthSupporters: number;
}

/** Alamat dasar aplikasi untuk tautan donasi dan URL overlay. */
export function appBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

/** Donasi lunas sungguhan (bukan alert uji). */
const real = { status: "PAID" as const, isTest: false };

export async function donationSummary(userId: string, now = new Date()): Promise<DonationSummary> {
  const dayStart = periodStart("day", now)!;
  const monthStart = periodStart("month", now)!;
  const [today, month, supporters] = await Promise.all([
    prisma.donation.aggregate({ where: { recipientId: userId, ...real, paidAt: { gte: dayStart } }, _sum: { amount: true } }),
    prisma.donation.aggregate({ where: { recipientId: userId, ...real, paidAt: { gte: monthStart } }, _sum: { amount: true }, _count: true }),
    prisma.donation.groupBy({ by: ["donorName"], where: { recipientId: userId, ...real, paidAt: { gte: monthStart } } }),
  ]);
  return {
    today: today._sum.amount ?? 0,
    month: month._sum.amount ?? 0,
    monthCount: month._count,
    monthSupporters: supporters.length,
  };
}

/** Leaderboard untuk semua periode sekaligus (dipilih di kartu tanpa memuat ulang halaman). */
export async function leaderboards(userId: string, limit = 5, now = new Date()): Promise<Record<Period, LeaderboardEntry[]>> {
  const lists = await Promise.all(PERIODS.map((period) => leaderboard(userId, period, limit, now)));
  return Object.fromEntries(PERIODS.map((period, i) => [period, lists[i]!])) as Record<Period, LeaderboardEntry[]>;
}
