import { z } from "zod";

import { ALERT_SOUND_IDS } from "./alert-sounds";
import { ALERT_ANIMATIONS, ALERT_POSITIONS, HEX_COLOR, MAX_SCALE, MIN_SCALE } from "./alert-style";

export const MIN_DONATION_FLOOR = 1_000;
export const MAX_DONATION = 10_000_000;
export const MAX_MESSAGE_LENGTH = 255;
export const DONATION_PRESETS = [10_000, 25_000, 50_000, 100_000] as const;

/** Slug yang tidak boleh dipakai karena bentrok dengan rute atau menyesatkan. */
export const RESERVED_SLUGS = new Set([
  "admin", "api", "dashboard", "login", "register", "onboarding", "overlay", "docs", "pricing", "privacy", "terms",
  "changelog", "jagalive", "support", "help", "settings", "billing", "donasi", "donate", "d",
]);

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Minimal 3 karakter.")
  .max(30, "Maksimal 30 karakter.")
  .regex(/^[a-z0-9][a-z0-9-]*[a-z0-9]$/, "Hanya huruf kecil, angka, dan tanda hubung; tidak boleh diawali/diakhiri tanda hubung.")
  .refine((slug) => !RESERVED_SLUGS.has(slug), "Nama ini dipakai sistem. Pilih yang lain.");

const rupiah = (min: number, label: string) =>
  z
    .number({ error: `${label} harus berupa angka.` })
    .int(`${label} harus bilangan bulat.`)
    .min(min, `${label} tidak boleh kurang dari Rp${min.toLocaleString("id-ID")}.`)
    .max(MAX_DONATION, `${label} maksimal Rp${MAX_DONATION.toLocaleString("id-ID")}.`);

/** Pengaturan halaman donasi milik kreator. */
export const donationPageSchema = z.object({
  slug: slugSchema,
  displayName: z.string().trim().min(2, "Minimal 2 karakter.").max(40, "Maksimal 40 karakter."),
  bio: z.string().trim().max(200, "Maksimal 200 karakter."),
  minAmount: rupiah(MIN_DONATION_FLOOR, "Donasi minimal"),
  isActive: z.boolean(),
  ttsEnabled: z.boolean(),
  ttsMinAmount: rupiah(0, "Minimal TTS"),
  alertMinAmount: rupiah(0, "Minimal alert"),
  alertDurationSec: z.number({ error: "Durasi harus berupa angka." }).int().min(3, "Minimal 3 detik.").max(30, "Maksimal 30 detik."),
});
export type DonationPageValues = z.infer<typeof donationPageSchema>;

/** Donasi dari penonton (halaman publik, tanpa login). */
export const createDonationSchema = z.object({
  slug: z.string().trim().min(3).max(30),
  donorName: z.string().trim().min(1, "Nama wajib diisi.").max(40, "Nama maksimal 40 karakter."),
  donorEmail: z.union([z.literal(""), z.string().trim().email("Email tidak valid.").max(120)]),
  amount: z.number("Nominal harus berupa angka.").int("Nominal harus bilangan bulat.").min(MIN_DONATION_FLOOR, `Nominal minimal Rp${MIN_DONATION_FLOOR.toLocaleString("id-ID")}.`).max(MAX_DONATION, `Nominal maksimal Rp${MAX_DONATION.toLocaleString("id-ID")}.`),
  message: z.string().trim().max(MAX_MESSAGE_LENGTH, `Pesan maksimal ${MAX_MESSAGE_LENGTH} karakter.`),
});
export type CreateDonationValues = z.infer<typeof createDonationSchema>;

/** Teks pengganti di alert untuk pesan/nama yang tidak boleh ditampilkan. */
export const HIDDEN_MESSAGE_TEXT = "Pesan ini tidak dapat ditampilkan";
export const HIDDEN_NAME_TEXT = "Seseorang";

export const MAX_GOAL = 1_000_000_000;

/** Target donasi: nominal kosong (null) berarti target dihapus. */
export const donationGoalSchema = z.object({
  title: z.string().trim().max(60, "Judul maksimal 60 karakter."),
  amount: z.union([z.null(), z.number({ error: "Target harus berupa angka." }).int("Target harus bilangan bulat.").min(10_000, "Target minimal Rp10.000.").max(MAX_GOAL, "Target terlalu besar.")]),
  /** Mulai menghitung dari nol lagi (dihitung dari sekarang). */
  restart: z.boolean(),
});
export type DonationGoalValues = z.infer<typeof donationGoalSchema>;

/** Pengaturan suara alert: efek saat muncul dan suara pembaca. */
export const alertSoundSchema = z.object({
  alertSound: z.enum(ALERT_SOUND_IDS),
  alertSoundVolume: z.number().int().min(0).max(100),
  /** Nama suara Google, mis. id-ID-Chirp3-HD-Achernar; null = otomatis (perempuan terbaik). */
  ttsVoice: z.union([z.null(), z.string().regex(/^[a-z]{2,3}-[A-Z]{2}-[A-Za-z0-9-]{1,60}$/, "Nama suara tidak valid.")]),
  ttsVolume: z.number().int().min(0).max(100),
});
export type AlertSoundValues = z.infer<typeof alertSoundSchema>;

export const alertAppearanceSchema = z.object({
  alertPosition: z.enum(ALERT_POSITIONS),
  alertColor: z.string().regex(HEX_COLOR, "Warna harus berupa kode #RRGGBB."),
  alertAnimation: z.enum(ALERT_ANIMATIONS),
  alertScale: z.number().int().min(MIN_SCALE, `Ukuran minimal ${MIN_SCALE}%.`).max(MAX_SCALE, `Ukuran maksimal ${MAX_SCALE}%.`),
  /** null = tanpa gambar spesial. */
  specialImageMinAmount: z.number().int("Harus bilangan bulat.").min(1_000, "Minimal Rp1.000.").max(100_000_000).nullable(),
});
export type AlertAppearanceValues = z.infer<typeof alertAppearanceSchema>;
