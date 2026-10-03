import { analyze, combineScore } from "./analyze";
import type { AnalysisContext, AnalysisResult, Classifier, Signal } from "./types";

/**
 * Seperti `analyze`, tetapi menambahkan sinyal dari model ML bila `classifier` diberikan
 * (nonaktif secara bawaan; dipakai untuk paket Pro). Kegagalan model tidak pernah menjatuhkan moderasi:
 * hasil kembali ke analisis aturan saja.
 */
export async function analyzeWithClassifier(
  message: string,
  context: AnalysisContext,
  classifier?: Classifier,
): Promise<AnalysisResult> {
  const base = analyze(message, context);
  if (!classifier || !message.trim()) return base;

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
    strength: Math.min(probability, 1),
  };
  const signals = [...base.signals, aiSignal].sort((a, b) => b.strength - a.strength);
  const score = combineScore(signals);
  const top = signals[0]!;
  return { ...base, signals, score, isSpam: score >= base.threshold, layer: top.layer, matchedRule: top.rule };
}
