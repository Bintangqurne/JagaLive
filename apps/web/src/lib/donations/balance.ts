/**
 * Saldo donasi kreator (SIMULASI, tanpa transfer sungguhan).
 *   bruto  = jumlah donasi lunas sungguhan (bukan alert uji)
 *   biaya  = biaya platform yang dikunci per donasi saat lunas (persen menurut paket kreator saat itu)
 *   bersih = bruto - biaya
 *   tersedia = bersih - penarikan yang sudah dicairkan - penarikan yang masih diproses
 * Penarikan yang ditolak mengembalikan saldo.
 */
/** Tarif bila biaya donasi belum tercatat (donasi lama sebelum biaya berjenjang). */
export const DEFAULT_FEE_PERCENT = 5;
export const PAYOUT_FEE = 2_500;
export const MIN_PAYOUT = 50_000;

/** Donasi di bawah ini hanya lewat QRIS/e-wallet: biaya tetap VA (±Rp4.000) melebihi biaya platform. */
export const SMALL_DONATION_LIMIT = 50_000;
/** Metode Midtrans Snap untuk donasi kecil (biaya persentase kecil, tanpa biaya tetap). */
export const SMALL_DONATION_PAYMENTS = ["other_qris", "gopay", "shopeepay"] as const;

export interface Balance {
  gross: number;
  platformFee: number;
  net: number;
  completed: number;
  requested: number;
  available: number;
}

export function platformFeeFor(amount: number, percent: number): number {
  return Math.round((amount * percent) / 100);
}

export function computeBalance(gross: number, platformFee: number, completed: number, requested: number): Balance {
  const net = gross - platformFee;
  return { gross, platformFee, net, completed, requested, available: Math.max(0, net - completed - requested) };
}
