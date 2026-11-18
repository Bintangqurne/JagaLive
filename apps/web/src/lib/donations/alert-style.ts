/** Pilihan tampilan alert overlay (dipakai dashboard, server, dan komponen overlay). */

export const ALERT_POSITIONS = ["top", "center", "bottom"] as const;
export type AlertPosition = (typeof ALERT_POSITIONS)[number];
export const POSITION_LABEL: Record<AlertPosition, string> = { top: "Atas", center: "Tengah", bottom: "Bawah" };

export const ALERT_ANIMATIONS = ["slide", "pop", "fade"] as const;
export type AlertAnimation = (typeof ALERT_ANIMATIONS)[number];
export const ANIMATION_LABEL: Record<AlertAnimation, string> = { slide: "Geser naik", pop: "Membesar", fade: "Memudar" };

/** Warna siap pakai; kreator juga bisa memilih warna bebas. */
export const COLOR_PRESETS = ["#0567FB", "#FD6118", "#16A34A", "#9333EA", "#E11D48", "#111827"] as const;

export const MIN_SCALE = 70;
export const MAX_SCALE = 150;

export const IMAGE_SLOTS = ["default", "special"] as const;
export type ImageSlot = (typeof IMAGE_SLOTS)[number];

export interface AlertStyle {
  position: AlertPosition;
  color: string;
  animation: AlertAnimation;
  /** Persen ukuran kartu. */
  scale: number;
}

export const DEFAULT_ALERT_STYLE: AlertStyle = { position: "bottom", color: "#0567FB", animation: "slide", scale: 100 };

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Nilai tersimpan → gaya yang aman dipakai (nilai tak dikenal kembali ke bawaan). */
export function toAlertStyle(page: { alertPosition: string; alertColor: string; alertAnimation: string; alertScale: number }): AlertStyle {
  return {
    position: (ALERT_POSITIONS as readonly string[]).includes(page.alertPosition) ? (page.alertPosition as AlertPosition) : DEFAULT_ALERT_STYLE.position,
    color: HEX.test(page.alertColor) ? page.alertColor : DEFAULT_ALERT_STYLE.color,
    animation: (ALERT_ANIMATIONS as readonly string[]).includes(page.alertAnimation) ? (page.alertAnimation as AlertAnimation) : DEFAULT_ALERT_STYLE.animation,
    scale: Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.round(page.alertScale) || 100)),
  };
}

/**
 * Slot gambar untuk donasi ini: "special" bila nominal mencapai batasnya dan gambarnya ada, selain itu "default" bila ada.
 */
export function pickImageSlot(amount: number, specialMinAmount: number | null, available: readonly ImageSlot[]): ImageSlot | null {
  if (specialMinAmount !== null && amount >= specialMinAmount && available.includes("special")) return "special";
  return available.includes("default") ? "default" : null;
}

/** Transformasi CSS posisi tersembunyi (sebelum masuk / sesudah keluar) menurut animasi. */
export function hiddenTransform(animation: AlertAnimation, position: AlertPosition): string {
  if (animation === "pop") return "scale(0.6)";
  if (animation === "fade") return "none";
  return position === "top" ? "translateY(-32px)" : "translateY(32px)";
}

export { HEX as HEX_COLOR };
