import { randomBytes } from "node:crypto";

/** Nomor order donasi, mis. DN-20261116-3F9A1C7B2D. Acak panjang karena nomor ini jadi "kunci" status di halaman publik. */
export function generateDonationOrderId(now = new Date()): string {
  const date = now.toISOString().slice(0, 10).replaceAll("-", "");
  return `DN-${date}-${randomBytes(5).toString("hex").toUpperCase()}`;
}

/** Rahasia di URL overlay OBS: 24 byte acak, base64url (32 karakter). */
export function generateOverlayToken(): string {
  return randomBytes(24).toString("base64url");
}

/** Slug awal dari nama, mis. "Raka Pratama" → "raka-pratama"; kosong bila tidak ada huruf/angka. */
export function slugFromName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24)
    .replace(/-+$/g, "");
}
