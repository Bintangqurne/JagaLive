import { combineScore } from "./analyze";
import type { AnalysisResult, Signal } from "./types";

/**
 * Tambahkan sinyal ekstra (banjir, model AI, dll.) ke hasil analisis: skor dihitung ulang (noisy-OR),
 * lalu keputusan, layer, dan alasan mengikuti sinyal terkuat. Hasil tanpa sinyal ekstra dikembalikan apa adanya.
 */
export function withExtraSignals(base: AnalysisResult, extra: readonly Signal[]): AnalysisResult {
  if (extra.length === 0) return base;
  const signals = [...base.signals, ...extra].sort((a, b) => b.strength - a.strength);
  const score = combineScore(signals);
  const top = signals[0]!;
  return { ...base, signals, score, isSpam: score >= base.threshold, layer: top.layer, matchedRule: top.rule };
}
