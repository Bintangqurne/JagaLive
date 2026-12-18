import "server-only";

import { authHeader as mlAuthHeader } from "@jagalive/engine";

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

async function resolveGoogleVoice(key: string, env: Env, fetchImpl: typeof fetch, preferred?: string | null): Promise<string | null> {
  if (preferred) return preferred;
  if (env.GOOGLE_TTS_VOICE?.trim()) return env.GOOGLE_TTS_VOICE.trim();
  if (googleVoice && googleVoice.key === key && Date.now() - googleVoice.at < 6 * 60 * 60_000) return googleVoice.name;
  const response = await fetchImpl(`${GOOGLE_API}/voices?languageCode=id-ID&key=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) return null;
  const body = (await response.json()) as { voices?: GoogleVoice[] };
  const name = pickFemaleVoice(body.voices ?? []);
  googleVoice = { key, name, at: Date.now() };
  return name;
}

async function googleSpeech(text: string, env: Env, fetchImpl: typeof fetch, preferred?: string | null): Promise<SpeechAudio | null> {
  const key = env.GOOGLE_TTS_API_KEY?.trim();
  if (!key) return null;
  const voice = await resolveGoogleVoice(key, env, fetchImpl, preferred);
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
    headers: { "Content-Type": "application/json", ...mlAuthHeader(env.JUDOL_ML_TOKEN) },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok || !response.headers.get("content-type")?.startsWith("audio/")) return null;
  return { audio: await response.arrayBuffer(), contentType: "audio/wav", provider: "local" };
}

export interface SpeechOptions {
  /** Suara Google pilihan kreator; null/undefined = otomatis (perempuan terbaik). */
  voice?: string | null;
}

export async function synthesizeSpeech(
  text: string,
  env: Env = process.env,
  fetchImpl: typeof fetch = fetch,
  options: SpeechOptions = {},
): Promise<SpeechAudio | null> {
  if (!text.trim()) return null;
  const cacheKey = `${options.voice ?? "auto"}|${text}`;
  const hit = cache.get(cacheKey);
  if (hit) return hit;
  const providers = [
    () => googleSpeech(text, env, fetchImpl, options.voice),
    () => localSpeech(text, env, fetchImpl),
  ];
  for (const provider of providers) {
    try {
      const result = await provider();
      if (result) {
        if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value as string);
        cache.set(cacheKey, result);
        return result;
      }
    } catch {
      // coba penyedia berikutnya
    }
  }
  return null;
}

export interface VoiceOption {
  name: string;
  gender: "FEMALE" | "MALE" | "NEUTRAL";
  /** Label ramah, mis. "Achernar · perempuan · Chirp3 HD". */
  label: string;
}

/** Daftar suara Google id-ID untuk dipilih kreator (perempuan dulu, lalu kualitas terbaik). Kosong bila tanpa kunci. */
let voiceList: { key: string; voices: VoiceOption[]; at: number } | null = null;

export async function listGoogleVoices(env: Env = process.env, fetchImpl: typeof fetch = fetch): Promise<VoiceOption[]> {
  const key = env.GOOGLE_TTS_API_KEY?.trim();
  if (!key) return [];
  if (voiceList && voiceList.key === key && Date.now() - voiceList.at < 6 * 60 * 60_000) return voiceList.voices;
  try {
    const response = await fetchImpl(`${GOOGLE_API}/voices?languageCode=id-ID&key=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return [];
    const body = (await response.json()) as { voices?: GoogleVoice[] };
    const voices = (body.voices ?? [])
      .filter((v) => (v.languageCodes ?? []).some((code) => code.toLowerCase() === "id-id"))
      .map((v) => {
        const gender = v.ssmlGender === "FEMALE" || v.ssmlGender === "MALE" ? v.ssmlGender : "NEUTRAL";
        const parts = v.name.replace(/^id-ID-/, "").split("-");
        const tier = parts.slice(0, -1).join(" ");
        const nick = parts.at(-1) ?? v.name;
        const genderLabel = gender === "FEMALE" ? "perempuan" : gender === "MALE" ? "laki-laki" : "netral";
        return { name: v.name, gender, label: `${nick} · ${genderLabel} · ${tier || "Standar"}` } satisfies VoiceOption;
      })
      .sort((a, b) => (a.gender === "FEMALE" ? 0 : 1) - (b.gender === "FEMALE" ? 0 : 1) || voiceRank(a.name) - voiceRank(b.name) || a.name.localeCompare(b.name));
    voiceList = { key, voices, at: Date.now() };
    return voices;
  } catch {
    return [];
  }
}

/** Untuk pengujian. */
export function resetSpeechCache() {
  cache.clear();
  googleVoice = null;
  voiceList = null;
}
