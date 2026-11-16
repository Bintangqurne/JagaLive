import { POLICY_PRESET_IDS, SENSITIVITIES } from "@jagalive/shared";
import { z } from "zod";

import { MAX_WORD_LENGTH, MAX_WORDS_PER_LIST, MIN_WORD_LENGTH } from "@/lib/onboarding";

/** Skema bersama untuk form dashboard (dipakai komponen klien dan server action). */

export { MAX_WORD_LENGTH, MAX_WORDS_PER_LIST, MIN_WORD_LENGTH };

/** "kustom" = pertahankan kebijakan eskalasi yang sudah tersimpan. */
export const settingsFormSchema = z.object({
  sensitivity: z.enum(SENSITIVITIES),
  policyPreset: z.enum([...POLICY_PRESET_IDS, "kustom"]),
  blockAllLinks: z.boolean(),
  blockSuspiciousDomains: z.boolean(),
  simulationMode: z.boolean(),
  /** Periksa nama akun, banjir pesan kembar, dan Mode Darurat. */
  checkAuthorNames: z.boolean(),
  floodProtection: z.boolean(),
  emergencyMode: z.boolean(),
  /** Perlindungan merek: hapus hinaan/perbandingan terhadap produk kreator. */
  brandProtection: z.boolean(),
  brandBlockDisparage: z.boolean(),
  brandBlockComparison: z.boolean(),
});
export type SettingsFormValues = z.infer<typeof settingsFormSchema>;

export const wordSchema = z
  .string()
  .transform((w) => w.trim().replace(/\s+/g, " "))
  .pipe(
    z
      .string()
      .min(MIN_WORD_LENGTH, `Minimal ${MIN_WORD_LENGTH} karakter.`)
      .max(MAX_WORD_LENGTH, `Maksimal ${MAX_WORD_LENGTH} karakter.`),
  );

export const whitelistedUserSchema = z.object({
  displayName: z.string().trim().min(2, "Nama minimal 2 karakter.").max(60, "Nama maksimal 60 karakter."),
  youtubeUserId: z
    .string()
    .trim()
    .min(3, "ID pengguna minimal 3 karakter.")
    .max(64, "ID pengguna maksimal 64 karakter.")
    .regex(/^[A-Za-z0-9_-]+$/, "ID hanya boleh huruf, angka, _ dan -."),
});
export type WhitelistedUserValues = z.infer<typeof whitelistedUserSchema>;

export const checkoutSchema = z.object({
  planId: z.string().min(3).max(64),
  cycle: z.enum(["MONTHLY", "YEARLY"]),
  /** Hanya dipakai mode simulasi; Midtrans Snap menampilkan pilihan metode sendiri. */
  method: z.enum(["QRIS", "VA_BCA", "GOPAY"]).default("QRIS"),
});
export type CheckoutValues = z.infer<typeof checkoutSchema>;
