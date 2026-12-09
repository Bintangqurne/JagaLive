import type { DetectionLayer, ModerationAction } from "@jagalive/shared";

/** Tipe yang dibagi antara server (SSE, server action) dan komponen klien Live Monitor. */

export interface FeedVerdict {
  action: ModerationAction;
  layer: DetectionLayer;
  rule: string | null;
  /** 0–1 */
  score: number;
  /** Dibatalkan oleh kreator ("tandai bukan spam"). */
  undone: boolean;
  /** Tindakan dilakukan manual oleh kreator. */
  manual: boolean;
  /** Siaran YouTube: status pengiriman tindakan ke YouTube oleh worker (tidak ada untuk Live Simulasi). */
  delivery?: DeliveryStatus;
  deliveryError?: string | null;
  /** Siaran YouTube: pencabutan timeout/ban setelah tindakan dibatalkan. */
  unban?: DeliveryStatus | null;
}

export type DeliveryStatus = "PENDING" | "APPLIED" | "FAILED" | "SKIPPED";

export interface FeedItem {
  index: number;
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  /** ISO 8601 */
  at: string;
  /** null = pesan wajar yang dibiarkan. */
  verdict: FeedVerdict | null;
  /** Siaran YouTube: pesan pemilik channel atau moderator (tidak dinilai dan tidak bisa ditindak). */
  role?: "owner" | "moderator" | null;
}

export interface LiveStats {
  messagesChecked: number;
  spamDeleted: number;
  usersTimedOut: number;
  usersBanned: number;
  elapsedSeconds: number;
  /** Sisa kuota jam live dalam detik; null = tanpa batas. */
  remainingSeconds: number | null;
  status: "ACTIVE" | "ENDED";
  /** Mode Darurat sedang aktif (sensitivitas dinaikkan sementara karena lonjakan spam). */
  emergencyActive: boolean;
  /** Sisa detik Mode Darurat; 0 bila tidak aktif. */
  emergencySecondsLeft: number;
}

/** Sama dengan SessionEndReason di @jagalive/engine (alasan yang tersimpan di LiveSession.endReason). */
export type EndReason =
  | "manual"
  | "quota"
  | "stale"
  | "chat-ended"
  | "offline"
  | "api-quota"
  | "stopped"
  | "suspended"
  | "disconnected"
  | "bot-off";

export type LiveMode = "simulation" | "youtube";

export type ManualActionKind = "DELETE" | "TIMEOUT" | "BAN" | "NOT_SPAM";

export type ManualActionResult =
  | { ok: true; item: FeedItem; stats: LiveStats }
  | { ok: false; error: string };

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (v: number) => String(v).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}
