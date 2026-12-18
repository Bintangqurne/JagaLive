import {
  analyze,
  classifyResult,
  EmergencyMonitor,
  FloodTracker,
  hasPromoCue,
  withExtraSignals,
  type AnalysisContext,
  type AnalysisResult,
  type Classifier,
} from "@jagalive/detection";
import { SENSITIVITY_THRESHOLDS } from "@jagalive/shared";
import { defaultAiClassifier } from "./judol-classifier";

/**
 * Urutan penilaian satu pesan, dikumpulkan di satu tempat agar mudah dites dan konsisten:
 *   sensitivitas (Ketat bila Mode Darurat) → analisis aturan (+ nama akun, + merek)
 *   → banjir pesan kembar → penilai AI (zona abu-abu, hanya paket yang punya) → pantau lonjakan.
 *
 * Murni (tanpa database). Waktu selalu berasal dari waktu pesan, sehingga memutar ulang pesan yang sama
 * menghasilkan keputusan yang sama.
 */

export interface PipelineConfig {
  /** Konteks analisis dasar (aturan, sensitivitas kreator, daftar kata, merek, dll.). */
  context: AnalysisContext;
  checkAuthorNames: boolean;
  floodProtection: boolean;
  emergencyMode: boolean;
  /** Paket memiliki deteksi AI. */
  aiDetection: boolean;
  /** Penilai AI. Bawaan: model judol bila JUDOL_ML_URL diisi, selain itu heuristik bawaan. */
  classifier?: Classifier;
  /** Mode Darurat yang sedang berjalan (ms epoch) dan deteksi terbaru, untuk melanjutkan antar-batch. */
  emergencyUntil?: number | null;
  recentDetections?: readonly number[];
}

export interface PipelineMessage {
  authorId: string;
  authorName: string;
  text: string;
  /** Waktu pesan (ms epoch). */
  at: number;
}

export type PipelineResult = AnalysisResult & {
  /** Pesan ini dinilai dengan sensitivitas Ketat karena Mode Darurat. */
  emergency: boolean;
};

export class MessagePipeline {
  private readonly flood = new FloodTracker();
  private readonly emergency: EmergencyMonitor;

  constructor(private readonly config: PipelineConfig) {
    this.emergency = new EmergencyMonitor(config.emergencyUntil ?? null, config.recentDetections ?? []);
  }

  private isWhitelisted(authorId: string): boolean {
    return this.config.context.whitelistedUserIds?.includes(authorId) ?? false;
  }

  /** Isi pelacak banjir dengan pesan sebelumnya (tanpa menilai) supaya batch berikutnya melanjutkan jendela waktunya. */
  warm(history: readonly PipelineMessage[]): void {
    if (!this.config.floodProtection) return;
    for (const message of history) {
      if (!this.isWhitelisted(message.authorId)) this.flood.observe({ authorId: message.authorId, text: message.text, at: message.at });
    }
  }

  async evaluate(message: PipelineMessage, authorViolationCount = 0): Promise<PipelineResult> {
    const { config } = this;
    const emergency = config.emergencyMode && this.emergency.isActive(message.at);

    let result = analyze(message.text, {
      ...config.context,
      sensitivity: emergency ? "STRICT" : config.context.sensitivity,
      protectDiscussion: config.context.protectDiscussion ?? config.context.sensitivity !== "STRICT",
      authorId: message.authorId,
      authorName: config.checkAuthorNames ? message.authorName : undefined,
      authorViolationCount,
    });

    // Darurat menurunkan ambang, tetapi satu kata ambigu ("gacor banget mainnya bang") tetap belum cukup: perlu dua sinyal.
    if (emergency && result.isSpam && result.signals.length < 2 && result.score < SENSITIVITY_THRESHOLDS[config.context.sensitivity]) {
      result = { ...result, isSpam: false };
    }

    if (config.floodProtection && !this.isWhitelisted(message.authorId)) {
      const signal = this.flood.observe({ authorId: message.authorId, text: message.text, at: message.at });
      // Kembar saja belum cukup: penonton asli juga kompak ("selamat ulang tahun bang"). Banjir hanya ditindak bila
      // teksnya sudah punya sinyal aturan atau ciri promosi (ajakan, kontak, iming-iming uang, tautan).
      if (signal && (result.signals.length > 0 || hasPromoCue(result.normalized))) result = withExtraSignals(result, [signal]);
    }

    if (config.aiDetection && !this.isWhitelisted(message.authorId)) {
      result = await classifyResult(message.text, result, config.classifier ?? defaultAiClassifier(), {
        grayZoneOnly: { minBaseSignal: 0.15 },
        maxStrength: 0.85,
      });
    }

    if (result.isSpam && config.emergencyMode) this.emergency.record(message.at);
    return { ...result, emergency };
  }

  /** Waktu berakhirnya Mode Darurat (untuk disimpan di sesi), atau null. */
  get emergencyUntil(): Date | null {
    const ends = this.emergency.endsAt;
    return ends === null ? null : new Date(ends);
  }
}
