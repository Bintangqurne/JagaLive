import { z } from "zod";

/** Kategori pengaduan, urut sesuai yang paling sering dipakai kreator. */
export const COMPLAINT_CATEGORIES = ["WRONG_DETECTION", "MISSED_SPAM", "BUG", "ACCOUNT_BILLING", "OTHER"] as const;
export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];

export const CATEGORY_LABEL: Record<ComplaintCategory, string> = {
  WRONG_DETECTION: "Salah deteksi (pesan wajar ikut dihapus)",
  MISSED_SPAM: "Spam judol lolos",
  BUG: "Bug atau error di aplikasi",
  ACCOUNT_BILLING: "Akun, paket, atau tagihan",
  OTHER: "Lainnya",
};

/** Label pendek untuk tabel admin. */
export const CATEGORY_SHORT: Record<ComplaintCategory, string> = {
  WRONG_DETECTION: "Salah deteksi",
  MISSED_SPAM: "Spam lolos",
  BUG: "Bug",
  ACCOUNT_BILLING: "Akun/tagihan",
  OTHER: "Lainnya",
};

export const COMPLAINT_STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED"] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const STATUS_LABEL: Record<ComplaintStatus, string> = {
  OPEN: "Baru",
  IN_PROGRESS: "Diproses",
  RESOLVED: "Selesai",
};

/** Batas pengaduan per akun per 24 jam, supaya formulir tidak dipakai untuk membanjiri admin. */
export const DAILY_COMPLAINT_LIMIT = 10;

export const complaintSchema = z.object({
  category: z.enum(COMPLAINT_CATEGORIES, { error: "Pilih jenis pengaduan." }),
  subject: z.string().trim().min(5, "Judul minimal 5 karakter.").max(120, "Judul maksimal 120 karakter."),
  message: z.string().trim().min(15, "Ceritakan masalahnya minimal 15 karakter.").max(2000, "Penjelasan maksimal 2000 karakter."),
  link: z
    .string()
    .trim()
    .max(300, "Link maksimal 300 karakter.")
    .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Link harus diawali http:// atau https://.")
    .optional()
    .default(""),
});
export type ComplaintValues = z.input<typeof complaintSchema>;

export const complaintReplySchema = z.object({
  status: z.enum(COMPLAINT_STATUSES),
  reply: z.string().trim().max(1000, "Balasan maksimal 1000 karakter.").default(""),
});
