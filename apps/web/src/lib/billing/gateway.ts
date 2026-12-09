import { addMonths } from "@jagalive/shared";

/**
 * Antarmuka pembayaran. Saat ini hanya ada SimulatedGateway (tanpa uang sungguhan);
 * gateway nyata (mis. Midtrans) cukup mengimplementasikan PaymentGateway ini.
 */

export const PAYMENT_METHODS = [
  { id: "QRIS", label: "QRIS", hint: "Pindai dengan aplikasi bank atau e-wallet apa pun" },
  { id: "VA_BCA", label: "Virtual Account BCA", hint: "Transfer lewat m-banking atau ATM" },
  { id: "GOPAY", label: "GoPay", hint: "Bayar langsung dari aplikasi Gojek" },
] as const;

/** Label metode dari Midtrans dan data lama, untuk ditampilkan di riwayat. */
const METHOD_LABELS: Record<string, string> = {
  VA_MANDIRI: "Virtual Account Mandiri",
  bank_transfer: "Transfer bank (VA)",
  echannel: "Mandiri Bill",
  credit_card: "Kartu kredit/debit",
  gopay: "GoPay",
  shopeepay: "ShopeePay",
  qris: "QRIS",
  other_qris: "QRIS",
  cstore: "Gerai (Indomaret/Alfamart)",
};

export function paymentMethodLabel(method: string | null): string {
  if (!method) return "—";
  return PAYMENT_METHODS.find((m) => m.id === method)?.label ?? METHOD_LABELS[method] ?? method;
}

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
  return addMonths(start, cycle === "YEARLY" ? 12 : 1);
}
