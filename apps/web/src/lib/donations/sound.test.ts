import { describe, expect, it, vi } from "vitest";

import { alertSoundSchema } from "./schemas";
import { checkSoundFile, detectAudioType, MAX_SOUND_BYTES } from "./sound-file";
import { listGoogleVoices, resetSpeechCache, synthesizeSpeech } from "./tts";

const bytes = (...parts: (string | number[])[]) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));

describe("detectAudioType", () => {
  it("mengenali WAV, OGG, MP3 (ID3 dan bingkai MPEG)", () => {
    expect(detectAudioType(bytes("RIFF", [0, 0, 0, 0], "WAVE"))).toBe("audio/wav");
    expect(detectAudioType(bytes("OggS", [0]))).toBe("audio/ogg");
    expect(detectAudioType(bytes("ID3", [3, 0]))).toBe("audio/mpeg");
    expect(detectAudioType(bytes([0xff, 0xfb, 0x90]))).toBe("audio/mpeg");
  });

  it("menolak berkas bukan audio walau namanya .mp3", () => {
    expect(detectAudioType(bytes("<html>"))).toBeNull();
    expect(detectAudioType(bytes([0x89], "PNG"))).toBeNull();
    expect(detectAudioType(bytes("RIFF", [0, 0, 0, 0], "AVI "))).toBeNull();
  });
});

describe("checkSoundFile", () => {
  it("menolak kosong dan lebih dari 1 MB", () => {
    expect(checkSoundFile(new Uint8Array())).toMatchObject({ ok: false });
    const big = new Uint8Array(MAX_SOUND_BYTES + 1);
    big.set([0x49, 0x44, 0x33]);
    expect(checkSoundFile(big)).toMatchObject({ ok: false, error: "Ukuran maksimal 1 MB." });
  });

  it("menerima audio sah", () => {
    expect(checkSoundFile(bytes("OggS", [0, 0]))).toEqual({ ok: true, type: "audio/ogg" });
  });
});

describe("alertSoundSchema", () => {
  const base = { alertSound: "koin", alertSoundVolume: 80, ttsVoice: null, ttsVolume: 100 };

  it("menerima pengaturan sah", () => {
    expect(alertSoundSchema.safeParse(base).success).toBe(true);
    expect(alertSoundSchema.safeParse({ ...base, ttsVoice: "id-ID-Chirp3-HD-Achernar" }).success).toBe(true);
  });

  it("menolak efek tak dikenal, volume di luar 0–100, dan nama suara aneh", () => {
    expect(alertSoundSchema.safeParse({ ...base, alertSound: "sirene" }).success).toBe(false);
    expect(alertSoundSchema.safeParse({ ...base, alertSoundVolume: 101 }).success).toBe(false);
    expect(alertSoundSchema.safeParse({ ...base, ttsVolume: -1 }).success).toBe(false);
    expect(alertSoundSchema.safeParse({ ...base, ttsVoice: "../../etc/passwd" }).success).toBe(false);
  });
});

describe("pilihan suara Google", () => {
  const voices = {
    voices: [
      { name: "id-ID-Standard-B", ssmlGender: "MALE", languageCodes: ["id-ID"] },
      { name: "id-ID-Wavenet-A", ssmlGender: "FEMALE", languageCodes: ["id-ID"] },
      { name: "id-ID-Chirp3-HD-Achernar", ssmlGender: "FEMALE", languageCodes: ["id-ID"] },
    ],
  };

  it("listGoogleVoices: perempuan dulu, kualitas terbaik dulu, label ramah", async () => {
    resetSpeechCache();
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(voices), { status: 200 }));
    const list = await listGoogleVoices({ GOOGLE_TTS_API_KEY: "k" }, fetchMock as unknown as typeof fetch);
    expect(list.map((v) => v.name)).toEqual(["id-ID-Chirp3-HD-Achernar", "id-ID-Wavenet-A", "id-ID-Standard-B"]);
    expect(list[0]!.label).toBe("Achernar · perempuan · Chirp3 HD");
    expect(list[2]!.label).toContain("laki-laki");
    expect(await listGoogleVoices({}, fetchMock as unknown as typeof fetch)).toEqual([]);
  });

  it("suara pilihan kreator dipakai dan cache dibedakan per suara", async () => {
    resetSpeechCache();
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ audioContent: Buffer.from("x").toString("base64") }), { status: 200 }));
    await synthesizeSpeech("halo", { GOOGLE_TTS_API_KEY: "k" }, fetchMock as unknown as typeof fetch, { voice: "id-ID-Standard-B" });
    await synthesizeSpeech("halo", { GOOGLE_TTS_API_KEY: "k" }, fetchMock as unknown as typeof fetch, { voice: "id-ID-Wavenet-A" });
    const names = fetchMock.mock.calls.map((c) => JSON.parse(String((c as unknown as [string, RequestInit])[1].body)).voice.name);
    expect(names).toEqual(["id-ID-Standard-B", "id-ID-Wavenet-A"]);
  });
});
