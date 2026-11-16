import { z } from "zod";

import { MAX_DONATION } from "./schemas";
import { MIN_PAYOUT } from "./balance";

export const PAYOUT_PROVIDERS = ["BCA", "BRI", "BNI", "Mandiri", "GoPay", "OVO", "DANA", "ShopeePay"] as const;

export const payoutRequestSchema = z.object({
  provider: z.enum(PAYOUT_PROVIDERS, { error: "Pilih bank atau e-wallet tujuan." }),
  accountName: z.string().trim().min(2, "Nama pemilik rekening minimal 2 karakter.").max(40, "Nama pemilik maksimal 40 karakter."),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{5,20}$/, "Nomor rekening/e-wallet hanya angka, 5–20 digit."),
  amount: z
    .number({ error: "Nominal harus berupa angka." })
    .int("Nominal harus bilangan bulat.")
    .min(MIN_PAYOUT, `Penarikan minimal Rp${MIN_PAYOUT.toLocaleString("id-ID")}.`)
    .max(MAX_DONATION * 100, "Nominal terlalu besar."),
});
export type PayoutRequestValues = z.infer<typeof payoutRequestSchema>;

/** Tujuan yang aman disimpan dan ditampilkan: hanya 4 digit terakhir nomor, tidak pernah nomor lengkap. */
export function maskDestination(provider: string, accountName: string, accountNumber: string): string {
  return `${provider} ••••${accountNumber.slice(-4)} a.n. ${accountName}`;
}
