/**
 * Aturan masa berlaku langganan (murni, tanpa database).
 *
 * - Paket Free: periode bergulir bulanan dan kuota jam live kembali nol di tiap periode baru.
 * - Paket berbayar (prabayar): setelah periode habis statusnya "menunggak" (PAST_DUE) selama masa tenggang,
 *   fitur tetap jalan. Setelah masa tenggang, atau bila sudah dibatalkan, turun ke paket Free.
 */

export const GRACE_DAYS = 7;
const DAY_MS = 86_400_000;

export type SubscriptionStatusName = "TRIAL" | "ACTIVE" | "PAST_DUE" | "CANCELED";

export interface SubscriptionSnapshot {
  status: SubscriptionStatusName;
  /** Paket gratis (harga bulanan 0). */
  isFree: boolean;
  currentPeriodEnd: Date;
}

export type SubscriptionChange =
  | { kind: "none" }
  /** Free: mulai periode baru dan reset kuota. */
  | { kind: "roll-free"; periodStart: Date; periodEnd: Date }
  /** Berbayar: periode habis, masuk masa tenggang. */
  | { kind: "past-due" }
  /** Berbayar: turun ke Free (masa tenggang habis atau dibatalkan). */
  | { kind: "lapse"; lapsedAt: Date; periodStart: Date; periodEnd: Date };

/** Tambah bulan kalender (UTC); tanggal 31 yang tak ada di bulan tujuan dipangkas ke akhir bulan. */
export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

/** Periode Free yang berisi `now`, dihitung dari batas periode lama. */
function rollFree(periodEnd: Date, now: Date): { periodStart: Date; periodEnd: Date } {
  let months = 1;
  while (addMonths(periodEnd, months).getTime() <= now.getTime()) months++;
  return { periodStart: addMonths(periodEnd, months - 1), periodEnd: addMonths(periodEnd, months) };
}

/** Perubahan yang perlu ditulis ke langganan pada waktu `now` (atau `none`). */
export function resolveSubscription(sub: SubscriptionSnapshot, now: Date): SubscriptionChange {
  if (now.getTime() < sub.currentPeriodEnd.getTime()) return { kind: "none" };

  if (sub.isFree) {
    const rolled = rollFree(sub.currentPeriodEnd, now);
    return { kind: "roll-free", ...rolled };
  }

  const graceEndsAt = sub.currentPeriodEnd.getTime() + GRACE_DAYS * DAY_MS;
  if (sub.status === "CANCELED" || now.getTime() >= graceEndsAt) {
    return { kind: "lapse", lapsedAt: now, periodStart: now, periodEnd: addMonths(now, 1) };
  }
  return sub.status === "PAST_DUE" ? { kind: "none" } : { kind: "past-due" };
}

/** Hari tersisa sampai masa tenggang berakhir (≥ 0); untuk pesan "turun ke Free dalam N hari". */
export function graceDaysLeft(periodEnd: Date, now: Date): number {
  const left = periodEnd.getTime() + GRACE_DAYS * DAY_MS - now.getTime();
  return Math.max(0, Math.ceil(left / DAY_MS));
}

export interface PaidPeriodInput {
  /** Langganan sekarang; null bila belum ada. */
  current: { samePlan: boolean; status: SubscriptionStatusName; start: Date; end: Date } | null;
  cycle: "MONTHLY" | "YEARLY";
}

/**
 * Periode setelah pembayaran. Perpanjangan paket yang sama menambah dari akhir periode yang masih berjalan, sehingga hari
 * yang sudah dibayar tidak hangus. Paket lain (atau periode yang sudah lewat) mulai dari sekarang.
 */
export function paidPeriod({ current, cycle }: PaidPeriodInput, now: Date): { start: Date; end: Date } {
  const months = cycle === "YEARLY" ? 12 : 1;
  const running = current !== null && current.samePlan && current.end.getTime() > now.getTime() && (current.status === "ACTIVE" || current.status === "TRIAL");
  return running ? { start: current.start, end: addMonths(current.end, months) } : { start: now, end: addMonths(now, months) };
}

/**
 * Kuota jam live bersifat per bulan, juga untuk paket tahunan. Mengembalikan jadwal reset berikutnya bila reset sudah
 * jatuh tempo di dalam periode yang masih berjalan, atau null.
 */
export function dueQuotaReset(sub: { quotaResetAt: Date | null; periodStart: Date; periodEnd: Date }, now: Date): Date | null {
  if (now.getTime() >= sub.periodEnd.getTime()) return null;
  const anchor = sub.quotaResetAt ?? addMonths(sub.periodStart, 1);
  if (now.getTime() < anchor.getTime()) return null;
  let months = 1;
  while (addMonths(anchor, months).getTime() <= now.getTime()) months++;
  return addMonths(anchor, months);
}

/** Hari tersisa (dibulatkan ke atas) sampai `end`; 0 bila sudah lewat. */
export function daysLeft(end: Date, now: Date): number {
  return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / DAY_MS));
}
