/** Validasi berkas suara unggahan kreator: jenis dikenali dari isi berkas (bukan nama/ekstensi), ukuran dibatasi. */
export const MAX_SOUND_BYTES = 1024 * 1024;

export type SoundType = "audio/mpeg" | "audio/wav" | "audio/ogg";

export function detectAudioType(bytes: Uint8Array): SoundType | null {
  const ascii = (start: number, length: number) => String.fromCharCode(...bytes.subarray(start, start + length));
  if (bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WAVE") return "audio/wav";
  if (bytes.length >= 4 && ascii(0, 4) === "OggS") return "audio/ogg";
  if (bytes.length >= 3 && ascii(0, 3) === "ID3") return "audio/mpeg";
  // Bingkai MPEG audio tanpa tag ID3: 11 bit sinkronisasi pertama bernilai 1.
  if (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1]! & 0xe0) === 0xe0) return "audio/mpeg";
  return null;
}

export type SoundCheck = { ok: true; type: SoundType } | { ok: false; error: string };

export function checkSoundFile(bytes: Uint8Array): SoundCheck {
  if (bytes.length === 0) return { ok: false, error: "Berkas kosong." };
  if (bytes.length > MAX_SOUND_BYTES) return { ok: false, error: "Ukuran maksimal 1 MB." };
  const type = detectAudioType(bytes);
  if (!type) return { ok: false, error: "Format tidak dikenali. Gunakan MP3, WAV, atau OGG." };
  return { ok: true, type };
}
