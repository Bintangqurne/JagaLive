import { EMERGENCY_WINDOW_MS, type AnalysisContext } from "@jagalive/detection";
import { computeSessionStats, resolveAction, type ActionPolicy, type ModerationAction, type SessionStats } from "@jagalive/shared";

import { MessagePipeline, type PipelineMessage } from "./pipeline";

/**
 * Inti moderasi satu batch pesan, dipakai bersama oleh Live Simulasi (web) dan worker YouTube.
 * Murni: tanpa database dan tanpa jaringan; semua riwayat masuk lewat parameter, semua hasil keluar lewat nilai kembalian.
 */

export interface BatchMessage {
  id: string;
  /** Nomor urut pesan dalam sesi (naik terus). Dipakai untuk menandai kapan sebuah akun di-ban. */
  index: number;
  authorId: string;
  authorName: string;
  text: string;
  publishedAt: Date;
}

export interface HistoryLog {
  authorId: string;
  action: ModerationAction;
  undone: boolean;
  detectionLayer: string;
  youtubeMessageId: string;
  createdAt: Date;
}

export interface SessionHistory {
  violations: Map<string, number>;
  /** authorId → nomor urut pesan saat di-ban (-1 bila tidak diketahui: dianggap di-ban sebelum semua pesan batch ini). */
  bannedAt: Map<string, number>;
  recentDetections: number[];
}

/** Ringkas log yang sudah ada menjadi riwayat pelanggaran, ban, dan deteksi terbaru. */
export function summarizeHistory(
  logs: readonly HistoryLog[],
  options: { indexOf: (messageId: string) => number | undefined; since: number },
): SessionHistory {
  const violations = new Map<string, number>();
  const bannedAt = new Map<string, number>();
  for (const log of logs) {
    if (log.undone) continue;
    // Aksi manual dan pelanggaran merek tidak menaikkan eskalasi hapus → timeout → ban.
    if (log.detectionLayer !== "MANUAL" && log.detectionLayer !== "BRAND") {
      violations.set(log.authorId, (violations.get(log.authorId) ?? 0) + 1);
    }
    if (log.action === "BAN") {
      const index = options.indexOf(log.youtubeMessageId) ?? -1;
      bannedAt.set(log.authorId, Math.min(bannedAt.get(log.authorId) ?? Infinity, index));
    }
  }
  const recentDetections = logs
    .filter((log) => log.detectionLayer !== "MANUAL" && log.createdAt.getTime() >= options.since - EMERGENCY_WINDOW_MS)
    .map((log) => log.createdAt.getTime());
  return { violations, bannedAt, recentDetections };
}

export interface BatchInput {
  context: AnalysisContext;
  policy: ActionPolicy;
  /** Mode simulasi pengaturan channel: semua deteksi hanya ditandai (FLAG), tidak ada tindakan. */
  simulationMode: boolean;
  checkAuthorNames: boolean;
  floodProtection: boolean;
  emergencyMode: boolean;
  aiDetection: boolean;
  emergencyUntil: number | null;
  history: SessionHistory;
  /** Jumlah pelanggaran lintas channel per akun. */
  reputation: ReadonlyMap<string, number>;
  /** Pesan sebelum batch untuk melanjutkan jendela waktu deteksi banjir. */
  warmup: readonly PipelineMessage[];
  messages: readonly BatchMessage[];
}

export interface BatchLog {
  youtubeMessageId: string;
  authorId: string;
  authorName: string;
  message: string;
  normalizedMessage: string;
  detectionLayer: NonNullable<Awaited<ReturnType<MessagePipeline["evaluate"]>>["layer"]>;
  matchedRule: string | null;
  score: number;
  action: ModerationAction;
  createdAt: Date;
}

export interface BatchOutput {
  checked: number;
  logs: BatchLog[];
  stats: SessionStats;
  /** Pelanggaran yang benar-benar menghapus pesan per akun (untuk reputasi lintas channel). */
  removedPerAuthor: Map<string, number>;
  /** Lama timeout (detik) per youtubeMessageId untuk log dengan aksi TIMEOUT. */
  timeoutSeconds: Map<string, number>;
  emergencyUntil: Date | null;
}

export async function moderateBatch(input: BatchInput): Promise<BatchOutput> {
  const { messages, history } = input;
  const violations = new Map(history.violations);
  const bannedAt = new Map(history.bannedAt);

  const pipeline = new MessagePipeline({
    context: input.context,
    checkAuthorNames: input.checkAuthorNames,
    floodProtection: input.floodProtection,
    emergencyMode: input.emergencyMode,
    aiDetection: input.aiDetection,
    emergencyUntil: input.emergencyUntil,
    recentDetections: history.recentDetections,
  });
  pipeline.warm(input.warmup);

  let checked = 0;
  const logs: BatchLog[] = [];
  const timeoutSeconds = new Map<string, number>();
  for (const message of messages) {
    // Akun yang sudah di-ban tidak bisa mengirim pesan lagi.
    const ban = bannedAt.get(message.authorId);
    if (ban !== undefined && ban < message.index) continue;

    checked++;
    const result = await pipeline.evaluate(
      { authorId: message.authorId, authorName: message.authorName, text: message.text, at: message.publishedAt.getTime() },
      input.reputation.get(message.authorId) ?? 0,
    );
    if (!result.isSpam || !result.layer) continue;

    let action: ModerationAction;
    if (result.layer === "BRAND") {
      // Kritik/perbandingan terhadap produk cukup dihapus: tanpa eskalasi timeout/ban dan tanpa catatan reputasi spammer.
      action = input.simulationMode ? "FLAG" : "DELETE";
    } else {
      const violationNumber = (violations.get(message.authorId) ?? 0) + 1;
      violations.set(message.authorId, violationNumber);
      const resolved = resolveAction(input.policy, violationNumber, input.simulationMode);
      action = resolved.action;
      if (resolved.timeoutSeconds !== undefined) timeoutSeconds.set(message.id, resolved.timeoutSeconds);
      if (action === "BAN") bannedAt.set(message.authorId, message.index);
    }

    logs.push({
      youtubeMessageId: message.id,
      authorId: message.authorId,
      authorName: message.authorName,
      message: message.text,
      normalizedMessage: result.normalized,
      detectionLayer: result.layer,
      matchedRule: result.matchedRule,
      score: result.score,
      action,
      createdAt: message.publishedAt,
    });
  }

  const stats = computeSessionStats(logs.map((l) => ({ action: l.action, undone: false })));
  const removedPerAuthor = new Map<string, number>();
  for (const log of logs) {
    if (log.action !== "FLAG" && log.detectionLayer !== "BRAND") {
      removedPerAuthor.set(log.authorId, (removedPerAuthor.get(log.authorId) ?? 0) + 1);
    }
  }
  return { checked, logs, stats, removedPerAuthor, timeoutSeconds, emergencyUntil: pipeline.emergencyUntil };
}
