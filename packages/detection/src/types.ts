import type { DetectionLayer, Sensitivity } from "@jagalive/shared";

export type RuleType = "KEYWORD" | "REGEX" | "DOMAIN";

/** Aturan deteksi global (bentuknya sama dengan baris tabel GlobalRule). */
export interface Rule {
  pattern: string;
  type: RuleType;
  /** BLOCK = pola spam; ALLOW = pola yang dikecualikan. Bawaan BLOCK. */
  effect?: "BLOCK" | "ALLOW";
  /** Kekuatan sinyal 0–1. */
  weight: number;
  isActive?: boolean;
  note?: string;
}

/** Satu sinyal yang berkontribusi pada skor. */
export interface Signal {
  layer: DetectionLayer;
  /** Penjelasan singkat yang bisa ditampilkan ke kreator/admin. */
  rule: string;
  /** Kekuatan 0–1. */
  strength: number;
}

/** Pengaturan perlindungan merek ("anti black campaign"); lihat brand.ts. */
export interface BrandOptions {
  /** Nama produk/merek yang dilindungi. */
  terms: readonly string[];
  /** Hapus hinaan dan jelek-jelekan. Bawaan true. */
  disparage?: boolean;
  /** Hapus perbandingan dengan produk lain. Bawaan true. */
  comparison?: boolean;
}

export interface AnalysisContext {
  sensitivity: Sensitivity;
  /** Aturan global. Bawaan: DEFAULT_GLOBAL_RULES. */
  rules?: readonly Rule[];
  /** Kata/frasa yang selalu dianggap spam di channel ini. */
  channelBlacklist?: readonly string[];
  /** Kata/frasa yang dikecualikan di channel ini (mis. "slot inventory"). */
  channelWhitelist?: readonly string[];
  /** ID user YouTube yang tidak pernah disaring. */
  whitelistedUserIds?: readonly string[];
  authorId?: string;
  /** Nama tampilan akun. Bila diisi, nama ikut diperiksa dengan aturan yang sama (sinyal berlabel "nama akun: …"). */
  authorName?: string;
  /** Jumlah pelanggaran akun ini lintas channel (SpammerReputation). */
  authorViolationCount?: number;
  /**
   * Lindungi penonton yang membahas, mengecam, atau curhat soal judi. Bawaan: aktif kecuali pada Ketat. Mode Darurat
   * tetap mengaktifkannya walau sensitivitasnya dinaikkan ke Ketat.
   */
  protectDiscussion?: boolean;
  blockAllLinks?: boolean;
  /** Bawaan true. Bila false, aturan DOMAIN dan sinyal tautan umum diabaikan. */
  blockSuspiciousDomains?: boolean;
  /** Bila diisi, pesan yang menghina atau membandingkan merek ini ikut ditandai (layer BRAND). */
  brand?: BrandOptions;
}

export interface AnalysisResult {
  isSpam: boolean;
  /** 0–1 */
  score: number;
  /** Layer sinyal terkuat; null bila tidak ada sinyal sama sekali. */
  layer: DetectionLayer | null;
  matchedRule: string | null;
  /** Teks setelah normalisasi (varian terbaik). */
  normalized: string;
  /** Ambang yang dipakai (sesuai sensitivitas). */
  threshold: number;
  signals: Signal[];
}

/** Titik colok model ML (paket Pro). Nonaktif secara bawaan. */
export interface Classifier {
  /** Mengembalikan peluang spam 0–1. */
  classify(message: string, normalized: string): Promise<number> | number;
}
