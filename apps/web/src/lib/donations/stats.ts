import "server-only";

import { prisma } from "@jagalive/db";

import { HIDDEN_NAME_TEXT } from "./schemas";

export interface RecentDonation {
  name: string;
  amount: number;
  /** null bila kosong atau disembunyikan moderasi (pesan judol tidak pernah tampil di running text). */
  message: string | null;
}

const TICKER_MESSAGE_MAX = 80;
import { periodStart, type Period } from "./period";

export interface GoalProgress {
  title: string;
  target: number;
  current: number;
  /** 0–100, dibatasi (target terlampaui tetap 100). */
  percent: number;
}

export interface LeaderboardEntry {
  name: string;
  total: number;
}

/** Donasi lunas sungguhan (bukan alert uji). */
const real = { status: "PAID" as const, isTest: false };

export async function goalProgress(userId: string): Promise<GoalProgress | null> {
  const page = await prisma.donationPage.findUnique({
    where: { userId },
    select: { goalTitle: true, goalAmount: true, goalStartedAt: true },
  });
  if (!page?.goalAmount || page.goalAmount <= 0) return null;
  const sum = await prisma.donation.aggregate({
    where: { recipientId: userId, ...real, ...(page.goalStartedAt ? { paidAt: { gte: page.goalStartedAt } } : {}) },
    _sum: { amount: true },
  });
  const current = sum._sum.amount ?? 0;
  return { title: page.goalTitle || "Target donasi", target: page.goalAmount, current, percent: Math.min(100, Math.round((current / page.goalAmount) * 100)) };
}

/** Donatur teratas pada periode. Nama yang disamarkan moderasi ditampilkan sebagai "Seseorang". */
export async function leaderboard(userId: string, period: Period, limit = 5, now = new Date()): Promise<LeaderboardEntry[]> {
  const start = periodStart(period, now);
  const groups = await prisma.donation.groupBy({
    by: ["donorName", "nameHidden"],
    where: { recipientId: userId, ...real, ...(start ? { paidAt: { gte: start } } : {}) },
    _sum: { amount: true },
    orderBy: { _sum: { amount: "desc" } },
    take: limit,
  });
  return groups.map((g) => ({ name: g.nameHidden ? HIDDEN_NAME_TEXT : g.donorName, total: g._sum.amount ?? 0 }));
}

/** Donasi lunas terbaru untuk running text. Nama/pesan yang disembunyikan moderasi tetap tersamar. */
export async function recentDonations(userId: string, limit = 8): Promise<RecentDonation[]> {
  const rows = await prisma.donation.findMany({
    where: { recipientId: userId, ...real },
    orderBy: { paidAt: "desc" },
    take: limit,
    select: { donorName: true, nameHidden: true, amount: true, message: true, messageHidden: true },
  });
  return rows.map((d) => {
    const text = d.message.trim();
    return {
      name: d.nameHidden ? HIDDEN_NAME_TEXT : d.donorName,
      amount: d.amount,
      message: d.messageHidden || !text ? null : text.length > TICKER_MESSAGE_MAX ? `${text.slice(0, TICKER_MESSAGE_MAX - 1)}…` : text,
    };
  });
}
