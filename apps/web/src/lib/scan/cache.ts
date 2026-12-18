import type { ScanReport } from "./analyze-comments";
import type { VideoInfo } from "./youtube-comments";

/** Hasil pindai yang sama untuk semua pengguna (status hapus-komentar dihitung terpisah per pengguna). */
export interface ScanResult {
  video: VideoInfo;
  sample: boolean;
  scannedAt: string;
  report: ScanReport;
}

const CACHE_MS = 15 * 60_000;
const MAX_ENTRIES = 200;

/** Hasil per video disimpan sebentar di memori; komentar mentah tidak disimpan di database. */
const cache = new Map<string, { at: number; data: ScanResult }>();

export function cachedScan(videoId: string): ScanResult | null {
  const hit = cache.get(videoId);
  return hit && Date.now() - hit.at < CACHE_MS ? hit.data : null;
}

export function rememberScan(videoId: string, data: ScanResult): void {
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!);
  cache.set(videoId, { at: Date.now(), data });
}

/** Dipanggil setelah komentar dihapus pemilik video, supaya pindai berikutnya membaca ulang dari YouTube. */
export function forgetScan(videoId: string): void {
  cache.delete(videoId);
}
