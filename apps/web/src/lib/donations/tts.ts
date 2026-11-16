import "server-only";

/**
 * Suara Bahasa Indonesia untuk alert donasi, dicoba berurutan:
 *   1. Google Cloud Text-to-Speech (GOOGLE_TTS_API_KEY): suara perempuan id-ID, dipilih otomatis dari daftar suara
 *      Google (utamakan Chirp3-HD/Neural2/WaveNet) atau ditetapkan lewat GOOGLE_TTS_VOICE.
 *   2. Layanan Python lokal (JUDOL_ML_URL → POST /tts, model MMS-TTS).
 * Keduanya gagal → null, dan overlay memakai suara browser.
 */

export interface SpeechAudio {
  audio: ArrayBuffer;
  contentType: string;
  provider: "google" | "local";
}

type Env = Record<string, string | undefined>;

const CACHE_SIZE = 50;
const cache = new Map<string, SpeechAudio>();
const GOOGLE_API = "https://texttospeech.googleapis.com/v1";

export function ttsConfigured(env: Env = process.env): boolean {
  return Boolean(env.GOOGLE_TTS_API_KEY?.trim() || env.JUDOL_ML_URL?.trim());
}

interface GoogleVoice {
  name: string;
  ssmlGender?: string;
  languageCodes?: string[];
}

/** Urutan kualitas suara Google (makin kecil makin diutamakan). */
function voiceRank(name: string): number {
  if (/Chirp3-HD/i.test(name)) return 0;
  if (/Chirp/i.test(name)) return 1;
  if (/Neural2/i.test(name)) return 2;
  if (/Wavenet/i.test(name)) return 3;
  if (/Standard/i.test(name)) return 4;
  return 5;
}

/** Pilih suara perempuan id-ID terbaik dari daftar suara Google. */
export function pickFemaleVoice(voices: GoogleVoice[]): string | null {
  const female = voices.filter((v) => v.ssmlGender === "FEMALE" && (v.languageCodes ?? []).some((code) => code.toLowerCase() === "id-id"));
  female.sort((a, b) => voiceRank(a.name) - voiceRank(b.name) || a.name.localeCompare(b.name));
  return female[0]?.name ?? null;
}

let googleVoice: { key: string; name: string | null; at: number } | null = null;

async function resolveGoogleVoice(key: string, env: Env, fetchImpl: typeof fetch): Promise<string | null> {
  if (env.GOOGLE_TTS_VOICE?.trim()) return env.GOOGLE_TTS_VOICE.trim();
  if (googleVoice && googleVoice.key === key && Date.now() - googleVoice.at < 6 * 60 * 60_000) return googleVoice.name;
  const response = await fetchImpl(`${GOOGLE_API}/voices?languageCode=id-ID&key=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) return null;
  const body = (await response.json()) as { voices?: GoogleVoice[] };
  const name = pickFemaleVoice(body.voices ?? []);
  googleVoice = { key, name, at: Date.now() };
  return name;
}

async function googleSpeech(text: string, env: Env, fetchImpl: typeof fetch): Promise<SpeechAudio | null> {
  const key = env.GOOGLE_TTS_API_KEY?.trim();
  if (!key) return null;
  const voice = await resolveGoogleVoice(key, env, fetchImpl);
  if (!voice) return null;
  const response = await fetchImpl(`${GOOGLE_API}/text:synthesize?key=${encodeURIComponent(key)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ input: { text }, voice: { languageCode: "id-ID", name: voice }, audioConfig: { audioEncoding: "MP3" } }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) return null;
  const body = (await response.json()) as { audioContent?: string };
  if (!body.audioContent) return null;
  const bytes = Buffer.from(body.audioContent, "base64");
  return { audio: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, contentType: "audio/mpeg", provider: "google" };
}

async function localSpeech(text: string, env: Env, fetchImpl: typeof fetch): Promise<SpeechAudio | null> {
  const base = env.JUDOL_ML_URL?.trim();
  if (!base) return null;
  const response = await fetchImpl(`${base.replace(/\/+$/, "")}/tts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok || !response.headers.get("content-type")?.startsWith("audio/")) return null;
  return { audio: await response.arrayBuffer(), contentType: "audio/wav", provider: "local" };
}

export async function synthesizeSpeech(text: string, env: Env = process.env, fetchImpl: typeof fetch = fetch): Promise<SpeechAudio | null> {
  if (!text.trim()) return null;
  const hit = cache.get(text);
  if (hit) return hit;
  for (const provider of [googleSpeech, localSpeech]) {
    try {
      const result = await provider(text, env, fetchImpl);
      if (result) {
        if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value as string);
        cache.set(text, result);
        return result;
      }
    } catch {
      // coba penyedia berikutnya
    }
  }
  return null;
}

/** Untuk pengujian. */
export function resetSpeechCache() {
  cache.clear();
  googleVoice = null;
}
