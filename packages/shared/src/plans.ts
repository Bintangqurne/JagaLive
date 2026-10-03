/** Definisi paket bawaan (dipakai seed). Harga dalam Rupiah. */
export interface PlanDefinition {
  name: string;
  description: string;
  priceMonthly: number;
  priceYearly: number;
  /** null = tanpa batas */
  liveHoursQuota: number | null;
  maxChannels: number;
  aiDetection: boolean;
  logRetentionDays: number;
  analytics: boolean;
  sortOrder: number;
}

export const PLAN_DEFINITIONS: readonly PlanDefinition[] = [
  {
    name: "Free",
    description: "Untuk mencoba JagaLive di satu channel.",
    priceMonthly: 0,
    priceYearly: 0,
    liveHoursQuota: 10,
    maxChannels: 1,
    aiDetection: false,
    logRetentionDays: 7,
    analytics: false,
    sortOrder: 1,
  },
  {
    name: "Pro",
    description: "Untuk kreator aktif yang live rutin setiap minggu.",
    priceMonthly: 99_000,
    priceYearly: 990_000,
    liveHoursQuota: 100,
    maxChannels: 3,
    aiDetection: true,
    logRetentionDays: 90,
    analytics: true,
    sortOrder: 2,
  },
  {
    name: "Business",
    description: "Untuk jaringan kreator dan agensi dengan banyak channel.",
    priceMonthly: 349_000,
    priceYearly: 3_490_000,
    liveHoursQuota: null,
    maxChannels: 20,
    aiDetection: true,
    logRetentionDays: 365,
    analytics: true,
    sortOrder: 3,
  },
];

export const SECONDS_PER_HOUR = 3600;

/** Kuota dalam detik; null berarti tanpa batas. */
export function quotaSeconds(liveHoursQuota: number | null): number | null {
  return liveHoursQuota === null ? null : liveHoursQuota * SECONDS_PER_HOUR;
}

/** Sisa kuota dalam detik (tidak pernah negatif); null berarti tanpa batas. */
export function remainingQuotaSeconds(
  liveHoursQuota: number | null,
  liveSecondsUsed: number,
): number | null {
  const total = quotaSeconds(liveHoursQuota);
  return total === null ? null : Math.max(total - liveSecondsUsed, 0);
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}
