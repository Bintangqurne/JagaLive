import { analyze } from "./analyze";
import { withExtraSignals } from "./merge";
import type { AnalysisContext, AnalysisResult, Classifier, Signal } from "./types";

export interface ClassifierOptions {
  /**
   * Hanya panggil model bila analisis aturan sudah punya sinyal sekuat ini tetapi belum melewati ambang
   * ("pesan abu-abu"). Mencegah model menandai pesan yang sama sekali tanpa bukti lain. Bawaan: selalu dipanggil.
   */
  grayZoneOnly?: { minBaseSignal: number };
  /** Batas atas kekuatan sinyal model (0–1). Bawaan 1. */
  maxStrength?: number;
}

/**
 * Seperti `analyze`, tetapi menambahkan sinyal dari model ML bila `classifier` diberikan
 * (nonaktif secara bawaan; dipakai untuk paket Pro). Kegagalan model tidak pernah menjatuhkan moderasi:
 * hasil kembali ke analisis aturan saja.
 */
export async function analyzeWithClassifier(
  message: string,
  context: AnalysisContext,
  classifier?: Classifier,
  options: ClassifierOptions = {},
): Promise<AnalysisResult> {
  return classifyResult(message, analyze(message, context), classifier, options);
}

/** Tambahkan sinyal model ke hasil analisis yang sudah ada (mis. setelah sinyal banjir digabung). */
export async function classifyResult(
  message: string,
  base: AnalysisResult,
  classifier?: Classifier,
  options: ClassifierOptions = {},
): Promise<AnalysisResult> {
  if (!classifier || !message.trim()) return base;
  if (options.grayZoneOnly) {
    const strongest = base.signals[0]?.strength ?? 0;
    if (base.isSpam || strongest < options.grayZoneOnly.minBaseSignal) return base;
  }

  let probability: number;
  try {
    probability = Number(await classifier.classify(message, base.normalized));
  } catch {
    return base;
  }
  if (!Number.isFinite(probability) || probability <= 0) return base;

  const aiSignal: Signal = {
    layer: "AI",
    rule: `model: peluang spam ${Math.round(Math.min(probability, 1) * 100)}%`,
    strength: Math.min(probability, options.maxStrength ?? 1),
  };
  return withExtraSignals(base, [aiSignal]);
}
