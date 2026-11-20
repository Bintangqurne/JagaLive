/** Format tampilan dashboard (aman dipakai di server maupun klien). Semua waktu ditampilkan dalam WIB. */

const TZ = "Asia/Jakarta";

const dateTime = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TZ,
});
const dateOnly = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: TZ });
const shortDate = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", timeZone: TZ });
const timeOnly = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: TZ });

export const formatDateTime = (value: Date | string | number) => `${dateTime.format(new Date(value))} WIB`;
export const formatDate = (value: Date | string | number) => dateOnly.format(new Date(value));
export const formatShortDate = (value: Date | string | number) => shortDate.format(new Date(value));
export const formatTime = (value: Date | string | number) => timeOnly.format(new Date(value));

/** Kunci tanggal yyyy-mm-dd menurut WIB (untuk pengelompokan harian). */
export function dayKey(value: Date | string | number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(value));
}

/** "2 jam 5 mnt", "45 mnt", "30 dtk". */
export function formatDurationLong(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return m > 0 ? `${h} jam ${m} mnt` : `${h} jam`;
  if (m > 0) return `${m} mnt`;
  return `${s} dtk`;
}

export const formatNumber = (n: number) => n.toLocaleString("id-ID");

/** Jam desimal untuk kuota, mis. 8,5 jam. */
export const formatHours = (seconds: number) =>
  `${(seconds / 3600).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jam`;

export const ACTION_LABEL = { FLAG: "Ditandai", DELETE: "Dihapus", TIMEOUT: "Timeout", BAN: "Di-ban" } as const;
export const LAYER_LABEL = {
  KEYWORD: "Kata kunci",
  REGEX: "Pola",
  LINK: "Tautan",
  AI: "AI",
  REPUTATION: "Reputasi",
  MANUAL: "Manual",
  BRAND: "Merek",
  FLOOD: "Banjir",
} as const;
export const FP_LABEL = { NONE: "—", PENDING: "Menunggu ditinjau", APPROVED: "Disetujui", REJECTED: "Ditolak" } as const;

/** Alasan sesi berakhir (LiveSession.endReason). */
export const END_REASON_LABEL: Record<string, string> = {
  manual: "Dihentikan kreator",
  quota: "Kuota jam live habis",
  stale: "Tidak aktif",
  "chat-ended": "Siaran selesai",
  offline: "Stream offline terlalu lama",
  "api-quota": "Kuota YouTube API habis",
  stopped: "Worker dimatikan",
  suspended: "Akun disuspend",
  disconnected: "Channel diputuskan",
  "bot-off": "Bot dimatikan",
};
