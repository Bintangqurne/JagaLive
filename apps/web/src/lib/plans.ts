import { prisma } from "@jagalive/db";
import { PLAN_DEFINITIONS } from "@jagalive/shared";

export interface PublicPlan {
  id: string;
  name: string;
  description: string | null;
  priceMonthly: number;
  priceYearly: number;
  liveHoursQuota: number | null;
  maxChannels: number;
  aiDetection: boolean;
  logRetentionDays: number;
  analytics: boolean;
  donationFeePercent: number;
}

/**
 * Daftar paket untuk halaman harga. Sumber utama tabel `Plan`;
 * bila database belum terhubung, dipakai definisi bawaan yang sama dengan seed.
 */
export async function getPlans(): Promise<PublicPlan[]> {
  try {
    const rows = await prisma.plan.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } });
    if (rows.length > 0) return rows;
  } catch (error) {
    console.warn("[plans] database tidak dapat dibaca, memakai definisi bawaan:", (error as Error).message);
  }
  return PLAN_DEFINITIONS.map((p) => ({ id: `plan_${p.name.toLowerCase()}`, ...p }));
}
