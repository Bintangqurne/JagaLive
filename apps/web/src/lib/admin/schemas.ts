import { z } from "zod";

/** Skema form panel admin (dipakai komponen klien dan server action). */

export const planFormSchema = z
  .object({
    name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(30, "Nama maksimal 30 karakter."),
    description: z.string().trim().max(200, "Deskripsi maksimal 200 karakter."),
    priceMonthly: z.number().int("Harus bilangan bulat.").min(0, "Tidak boleh negatif.").max(100_000_000),
    priceYearly: z.number().int("Harus bilangan bulat.").min(0, "Tidak boleh negatif.").max(1_000_000_000),
    /** null = tanpa batas */
    liveHoursQuota: z.number().int("Harus bilangan bulat.").min(1, "Minimal 1 jam.").max(100_000).nullable(),
    maxChannels: z.number().int("Harus bilangan bulat.").min(1, "Minimal 1.").max(1000),
    logRetentionDays: z.number().int("Harus bilangan bulat.").min(1, "Minimal 1 hari.").max(3650),
    donationFeePercent: z.number().int("Harus bilangan bulat.").min(0, "Tidak boleh negatif.").max(20, "Maksimal 20%."),
    aiDetection: z.boolean(),
    analytics: z.boolean(),
    sortOrder: z.number().int().min(0).max(1000),
    isActive: z.boolean(),
  })
  .refine((p) => p.priceMonthly === 0 || p.priceYearly > 0, { message: "Harga tahunan wajib diisi untuk paket berbayar.", path: ["priceYearly"] });
export type PlanFormValues = z.infer<typeof planFormSchema>;

export const ruleFormSchema = z.object({
  pattern: z.string().trim().min(1, "Pola wajib diisi.").max(300, "Pola maksimal 300 karakter."),
  type: z.enum(["KEYWORD", "REGEX", "DOMAIN"]),
  effect: z.enum(["BLOCK", "ALLOW"]),
  weight: z.number().min(0.05, "Bobot minimal 0,05.").max(1, "Bobot maksimal 1."),
  note: z.string().trim().max(120, "Catatan maksimal 120 karakter."),
  isActive: z.boolean(),
});
export type RuleFormValues = z.infer<typeof ruleFormSchema>;

export const testMessageSchema = z.string().trim().min(1, "Pesan wajib diisi.").max(500, "Maksimal 500 karakter.");
