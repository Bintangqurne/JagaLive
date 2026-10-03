/**
 * Antarmuka pembayaran. Saat ini hanya ada SimulatedGateway (tanpa uang sungguhan);
 * gateway nyata (mis. Midtrans) cukup mengimplementasikan PaymentGateway ini.
 */

export const PAYMENT_METHODS = [
  { id: "QRIS", label: "QRIS", hint: "Pindai dengan aplikasi bank atau e-wallet apa pun" },
  { id: "VA_BCA", label: "Virtual Account BCA", hint: "Transfer lewat m-banking atau ATM" },
  { id: "GOPAY", label: "GoPay", hint: "Bayar langsung dari aplikasi Gojek" },
] as const;

export type PaymentMethodId = (typeof PAYMENT_METHODS)[number]["id"];

export interface ChargeRequest {
  orderId: string;
  amount: number;
  method: PaymentMethodId;
}

export interface ChargeResult {
  status: "PAID" | "FAILED";
  reference: string;
}

export interface PaymentGateway {
  charge(request: ChargeRequest): Promise<ChargeResult>;
}

/** Selalu berhasil setelah jeda singkat agar terasa seperti menunggu konfirmasi pembayaran. */
export class SimulatedGateway implements PaymentGateway {
  async charge(request: ChargeRequest): Promise<ChargeResult> {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    return { status: "PAID", reference: `SIM-${request.method}-${request.orderId}` };
  }
}

export const paymentGateway: PaymentGateway = new SimulatedGateway();

/** Nomor order unik, mis. JL-20261003-AB12. */
export function generateOrderId(now = new Date()): string {
  const date = now.toISOString().slice(0, 10).replaceAll("-", "");
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `JL-${date}-${suffix}`;
}

/** Akhir periode: +1 bulan atau +1 tahun dari awal. */
export function periodEnd(start: Date, cycle: "MONTHLY" | "YEARLY"): Date {
  const end = new Date(start);
  if (cycle === "YEARLY") end.setUTCFullYear(end.getUTCFullYear() + 1);
  else end.setUTCMonth(end.getUTCMonth() + 1);
  return end;
}
