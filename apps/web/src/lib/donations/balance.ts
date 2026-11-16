/**
 * Saldo donasi kreator (SIMULASI, tanpa transfer sungguhan).
 *   bruto  = jumlah donasi lunas sungguhan (bukan alert uji)
 *   biaya  = 5% platform dari bruto
 *   bersih = bruto - biaya
 *   tersedia = bersih - penarikan yang sudah dicairkan - penarikan yang masih diproses
 * Penarikan yang ditolak mengembalikan saldo.
 */
export const PLATFORM_FEE_PERCENT = 5;
export const PAYOUT_FEE = 2_500;
export const MIN_PAYOUT = 50_000;

export interface Balance {
  gross: number;
  platformFee: number;
  net: number;
  completed: number;
  requested: number;
  available: number;
}

export function computeBalance(gross: number, completed: number, requested: number): Balance {
  const platformFee = Math.round((gross * PLATFORM_FEE_PERCENT) / 100);
  const net = gross - platformFee;
  return { gross, platformFee, net, completed, requested, available: Math.max(0, net - completed - requested) };
}
