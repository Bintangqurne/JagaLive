import { heuristicClassifier, type Classifier } from "@jagalive/detection";

/**
 * Penilai zona abu-abu yang memanggil layanan model judol (ml/judol/server.py).
 *
 * - Aktif bila JUDOL_ML_URL diisi (mis. http://127.0.0.1:8765); tanpa itu dipakai penilai heuristik bawaan.
 * - Skor yang dipakai: `judol_promo` dan `judol_partisipasi` (diskusi belum layak otomatis, lihat README model).
 *   Ambang promo model sengaja rendah (0,11) demi recall, jadi di sini skor di bawah JUDOL_ML_MIN_SCORE
 *   (bawaan 0,5) dianggap 0 supaya obrolan biasa tentang judi tidak ikut tertandai.
 * - Layanan lambat/mati tidak pernah menahan moderasi: ada batas waktu, dan setelah beberapa kegagalan beruntun
 *   layanan dilewati sebentar (circuit breaker) sementara penilai heuristik mengambil alih.
 */

export interface JudolClassifierOptions {
  baseUrl: string;
  /** Skor minimal agar dianggap sinyal (0–1). */
  minScore?: number;
  timeoutMs?: number;
  /** Gagal beruntun sebelum layanan dilewati. */
  failureLimit?: number;
  /** Lama layanan dilewati setelah gagal beruntun. */
  cooldownMs?: number;
  /** Token Hugging Face untuk Space private (dikirim sebagai `Authorization: Bearer`). */
  token?: string;
  /** Untuk pengujian. */
  fetchImpl?: typeof fetch;
  now?: () => number;
}

interface PredictResponse {
  results?: { scores?: Record<string, number> }[];
}

const USED_TARGETS = ["judol_promo", "judol_partisipasi"] as const;
const CACHE_SIZE = 500;

/** Header otorisasi untuk layanan model di Hugging Face Space private (JUDOL_ML_TOKEN); kosong bila tanpa token. */
export function authHeader(token: string | undefined): Record<string, string> {
  const value = token?.trim();
  return value ? { Authorization: `Bearer ${value}` } : {};
}

export function createJudolClassifier(options: JudolClassifierOptions): Classifier {
  const url = `${options.baseUrl.replace(/\/+$/, "")}/predict`;
  const minScore = options.minScore ?? 0.5;
  const timeoutMs = options.timeoutMs ?? 1500;
  const failureLimit = options.failureLimit ?? 3;
  const cooldownMs = options.cooldownMs ?? 30_000;
  const doFetch = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now;

  let failures = 0;
  let pausedUntil = 0;
  // Spam sering berulang persis sama; cache menghemat panggilan model.
  const cache = new Map<string, number>();

  async function score(text: string): Promise<number> {
    const response = await doFetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeader(options.token) },
      body: JSON.stringify({ texts: [text] }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`layanan model menjawab ${response.status}`);
    const scores = ((await response.json()) as PredictResponse).results?.[0]?.scores;
    if (!scores) throw new Error("jawaban layanan model tidak dikenali");
    return Math.max(0, ...USED_TARGETS.map((target) => Number(scores[target]) || 0));
  }

  return {
    async classify(message, normalized) {
      const key = normalized || message;
      const cached = cache.get(key);
      if (cached !== undefined) return cached >= minScore ? cached : 0;

      if (now() < pausedUntil) return heuristicClassifier.classify(message, normalized);
      try {
        const value = await score(message);
        failures = 0;
        if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value as string);
        cache.set(key, value);
        return value >= minScore ? value : 0;
      } catch {
        failures++;
        if (failures >= failureLimit) {
          pausedUntil = now() + cooldownMs;
          failures = 0;
        }
        return heuristicClassifier.classify(message, normalized);
      }
    },
  };
}

let shared: { url: string; classifier: Classifier } | null = null;

/**
 * Penilai AI yang dipakai pipeline: model judol bila JUDOL_ML_URL diisi, selain itu heuristik bawaan.
 * Dibuat sekali per proses supaya cache dan circuit breaker-nya dipakai bersama.
 */
export function defaultAiClassifier(env: NodeJS.ProcessEnv = process.env): Classifier {
  const baseUrl = env.JUDOL_ML_URL?.trim();
  if (!baseUrl) return heuristicClassifier;
  if (!shared || shared.url !== baseUrl) {
    const minScore = Number(env.JUDOL_ML_MIN_SCORE);
    const timeoutMs = Number(env.JUDOL_ML_TIMEOUT_MS);
    shared = {
      url: baseUrl,
      classifier: createJudolClassifier({
        baseUrl,
        token: env.JUDOL_ML_TOKEN,
        minScore: Number.isFinite(minScore) && minScore > 0 ? minScore : undefined,
        timeoutMs: Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : undefined,
      }),
    };
  }
  return shared.classifier;
}
