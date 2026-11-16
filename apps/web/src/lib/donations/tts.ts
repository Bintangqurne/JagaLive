import "server-only";

/**
 * Suara Bahasa Indonesia dari layanan Python (ml/judol/server.py, endpoint /tts, model MMS-TTS). Alamatnya sama dengan
 * layanan model judol (JUDOL_ML_URL). Tidak dikonfigurasi atau layanan mati → null, dan overlay memakai suara browser.
 */
const CACHE_SIZE = 50;
const cache = new Map<string, ArrayBuffer>();

export function ttsConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.JUDOL_ML_URL?.trim());
}

export async function synthesizeSpeech(text: string): Promise<ArrayBuffer | null> {
  const base = process.env.JUDOL_ML_URL?.trim();
  if (!base || !text.trim()) return null;
  const hit = cache.get(text);
  if (hit) return hit;
  try {
    const response = await fetch(`${base.replace(/\/+$/, "")}/tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok || !response.headers.get("content-type")?.startsWith("audio/")) return null;
    const audio = await response.arrayBuffer();
    if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value as string);
    cache.set(text, audio);
    return audio;
  } catch {
    return null;
  }
}
