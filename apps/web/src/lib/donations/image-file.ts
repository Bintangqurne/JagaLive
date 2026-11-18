/** Validasi gambar/GIF alert unggahan kreator: jenis dikenali dari isi berkas (bukan nama/ekstensi), ukuran dibatasi. */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export type ImageType = "image/png" | "image/jpeg" | "image/gif" | "image/webp";

export function detectImageType(bytes: Uint8Array): ImageType | null {
  const ascii = (start: number, length: number) => String.fromCharCode(...bytes.subarray(start, start + length));
  if (bytes.length >= 8 && bytes[0] === 0x89 && ascii(1, 3) === "PNG" && bytes[4] === 0x0d && bytes[5] === 0x0a) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 6 && (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a")) return "image/gif";
  if (bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return "image/webp";
  return null;
}

export type ImageCheck = { ok: true; type: ImageType } | { ok: false; error: string };

export function checkImageFile(bytes: Uint8Array): ImageCheck {
  if (bytes.length === 0) return { ok: false, error: "Berkas kosong." };
  if (bytes.length > MAX_IMAGE_BYTES) return { ok: false, error: "Ukuran maksimal 2 MB." };
  const type = detectImageType(bytes);
  if (!type) return { ok: false, error: "Format tidak dikenali. Gunakan PNG, JPG, GIF, atau WEBP." };
  return { ok: true, type };
}
