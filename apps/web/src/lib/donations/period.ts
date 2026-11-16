/** Periode leaderboard. Hari dan bulan dihitung menurut waktu Indonesia barat (WIB, UTC+7) karena itu zona kreatornya. */
export const PERIODS = ["day", "month", "all"] as const;
export type Period = (typeof PERIODS)[number];

export const PERIOD_LABEL: Record<Period, string> = { day: "Hari ini", month: "Bulan ini", all: "Sepanjang waktu" };

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export function parsePeriod(value: string | null | undefined): Period {
  return (PERIODS as readonly string[]).includes(value ?? "") ? (value as Period) : "month";
}

/** Awal periode (UTC) atau null untuk "all". */
export function periodStart(period: Period, now = new Date()): Date | null {
  if (period === "all") return null;
  const local = new Date(now.getTime() + WIB_OFFSET_MS);
  const startLocal = period === "day" ? Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) : Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1);
  return new Date(startLocal - WIB_OFFSET_MS);
}
