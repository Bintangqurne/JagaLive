import { beforeEach, describe, expect, it, vi } from "vitest";

import { pickFemaleVoice, resetSpeechCache, synthesizeSpeech } from "./tts";

const VOICES = {
  voices: [
    { name: "id-ID-Standard-B", ssmlGender: "MALE", languageCodes: ["id-ID"] },
    { name: "id-ID-Wavenet-A", ssmlGender: "FEMALE", languageCodes: ["id-ID"] },
    { name: "id-ID-Chirp3-HD-Aoede", ssmlGender: "FEMALE", languageCodes: ["id-ID"] },
    { name: "id-ID-Chirp3-HD-Puck", ssmlGender: "MALE", languageCodes: ["id-ID"] },
    { name: "en-US-Neural2-F", ssmlGender: "FEMALE", languageCodes: ["en-US"] },
  ],
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const mp3 = Buffer.from("ID3-palsu").toString("base64");

beforeEach(() => resetSpeechCache());

describe("pickFemaleVoice", () => {
  it("memilih suara perempuan id-ID terbaik (Chirp3-HD > WaveNet), mengabaikan laki-laki dan bahasa lain", () => {
    expect(pickFemaleVoice(VOICES.voices)).toBe("id-ID-Chirp3-HD-Aoede");
    expect(pickFemaleVoice(VOICES.voices.filter((v) => !v.name.includes("Chirp")))).toBe("id-ID-Wavenet-A");
    expect(pickFemaleVoice([{ name: "id-ID-Standard-B", ssmlGender: "MALE", languageCodes: ["id-ID"] }])).toBeNull();
  });
});

describe("synthesizeSpeech", () => {
  it("memakai Google bila kunci diisi: memilih suara perempuan lalu mengembalikan MP3", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes("/voices")) return json(VOICES);
      if (u.includes("text:synthesize")) return json({ audioContent: mp3 });
      throw new Error(`tak terduga: ${u}`);
    });
    const result = await synthesizeSpeech("halo kak", { GOOGLE_TTS_API_KEY: "kunci" }, fetchMock as unknown as typeof fetch);
    expect(result).toMatchObject({ provider: "google", contentType: "audio/mpeg" });
    expect(Buffer.from(result!.audio).toString()).toBe("ID3-palsu");
    const body = JSON.parse(String((fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].body));
    expect(body.voice).toEqual({ languageCode: "id-ID", name: "id-ID-Chirp3-HD-Aoede" });
  });

  it("teks yang sama memakai cache (tanpa panggilan ulang)", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => (String(url).includes("/voices") ? json(VOICES) : json({ audioContent: mp3 })));
    await synthesizeSpeech("sama", { GOOGLE_TTS_API_KEY: "k" }, fetchMock as unknown as typeof fetch);
    const calls = fetchMock.mock.calls.length;
    await synthesizeSpeech("sama", { GOOGLE_TTS_API_KEY: "k" }, fetchMock as unknown as typeof fetch);
    expect(fetchMock.mock.calls.length).toBe(calls);
  });

  it("GOOGLE_TTS_VOICE menetapkan suara tanpa membaca daftar suara", async () => {
    const fetchMock = vi.fn(async () => json({ audioContent: mp3 }));
    await synthesizeSpeech("halo", { GOOGLE_TTS_API_KEY: "k", GOOGLE_TTS_VOICE: "id-ID-Wavenet-A" }, fetchMock as unknown as typeof fetch);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body)).voice.name).toBe("id-ID-Wavenet-A");
  });

  it("Google gagal → memakai layanan Python lokal", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes("googleapis")) return json({ error: { message: "billing disabled" } }, 403);
      return new Response(new Uint8Array([82, 73, 70, 70]), { status: 200, headers: { "Content-Type": "audio/wav" } });
    });
    const result = await synthesizeSpeech("halo", { GOOGLE_TTS_API_KEY: "k", JUDOL_ML_URL: "http://127.0.0.1:8765" }, fetchMock as unknown as typeof fetch);
    expect(result).toMatchObject({ provider: "local", contentType: "audio/wav" });
  });

  it("tanpa konfigurasi atau semua gagal → null (overlay memakai suara browser)", async () => {
    expect(await synthesizeSpeech("halo", {}, vi.fn() as unknown as typeof fetch)).toBeNull();
    const down = vi.fn(async () => {
      throw new Error("ECONNREFUSED");
    });
    expect(await synthesizeSpeech("halo lagi", { JUDOL_ML_URL: "http://127.0.0.1:1" }, down as unknown as typeof fetch)).toBeNull();
  });
});
