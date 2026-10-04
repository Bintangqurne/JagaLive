import { normalizeVariants } from "./normalize";
import type { Signal } from "./types";

/**
 * Deteksi banjir pesan kembar: teks yang SAMA dikirim banyak akun berbeda dalam waktu singkat adalah ciri
 * serangan bot, sekalipun polanya belum ada di aturan. Pesan awal (sebelum ambang tercapai) lolos; mulai
 * pesan ke-`minAuthors` semuanya ditandai.
 */

export interface FloodOptions {
  /** Jendela waktu (ms). */
  windowMs: number;
  /** Jumlah akun berbeda yang membuat teks sama dianggap banjir. */
  minAuthors: number;
  /** Teks lebih pendek dari ini (setelah dipadatkan) diabaikan: "halo", "gas", dll. wajar kembar. */
  minLength: number;
}

export const DEFAULT_FLOOD_OPTIONS: FloodOptions = { windowMs: 60_000, minAuthors: 4, minLength: 16 };

export interface FloodMessage {
  authorId: string;
  text: string;
  /** Waktu pesan (ms epoch). */
  at: number;
}

/** Kunci perbandingan: teks ternormalisasi tanpa spasi/simbol, sehingga variasi penulisan tetap dianggap sama. */
export function floodKey(text: string): string {
  const decoded = normalizeVariants(text)[1] ?? normalizeVariants(text)[0]!;
  return decoded.compact;
}

export class FloodTracker {
  private readonly options: FloodOptions;
  /** kunci teks -> (akun -> waktu terakhir mengirim) */
  private readonly seen = new Map<string, Map<string, number>>();

  constructor(options: Partial<FloodOptions> = {}) {
    this.options = { ...DEFAULT_FLOOD_OPTIONS, ...options };
  }

  /**
   * Catat sebuah pesan (urut menurut waktu). Mengembalikan sinyal bila pesan ini bagian dari banjir,
   * selain itu null. Kekuatan naik seiring jumlah akun yang terlibat.
   */
  observe(message: FloodMessage): Signal | null {
    const key = floodKey(message.text);
    if (key.length < this.options.minLength) return null;

    const cutoff = message.at - this.options.windowMs;
    const authors = this.seen.get(key) ?? new Map<string, number>();
    for (const [authorId, at] of authors) if (at < cutoff) authors.delete(authorId);
    authors.set(message.authorId, message.at);
    this.seen.set(key, authors);
    this.prune(cutoff);

    const count = authors.size;
    if (count < this.options.minAuthors) return null;
    return {
      layer: "FLOOD",
      rule: `banjir: pesan sama dari ${count} akun dalam ${Math.round(this.options.windowMs / 1000)} detik`,
      strength: Math.min(0.95, 0.7 + 0.05 * (count - this.options.minAuthors)),
    };
  }

  /** Buang kunci yang semua akunnya sudah di luar jendela supaya memori tidak membesar. */
  private prune(cutoff: number): void {
    if (this.seen.size < 200) return;
    for (const [key, authors] of this.seen) {
      let alive = false;
      for (const at of authors.values()) if (at >= cutoff) alive = true;
      if (!alive) this.seen.delete(key);
    }
  }
}
