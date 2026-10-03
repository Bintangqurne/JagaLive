import {
  BRAND_ATTACKER_NAMES,
  BRAND_COMPARISON,
  BRAND_DISPARAGE,
  BRAND_SAFE,
} from "./mock-brand-data";
import {
  disguise,
  NORMAL_MESSAGES,
  NORMAL_NAMES,
  SPAM_TEMPLATES,
  SPAMMER_NAMES,
} from "./mock-data";
import { simMessageId } from "./ids";
import { int, mixSeed, mulberry32, pick } from "./rng";
import type { LiveChatMessage, LiveChatProvider, PollResult } from "./provider";

/** Jarak rata-rata antar pesan (ms); tiap pesan diberi jitter kecil agar tidak terlalu seragam. */
export const BASE_INTERVAL_MS = 900;
const JITTER_MS = 600;
const MAX_MESSAGES_PER_POLL = 500;

/** "Serangan" bot: tiap ATTACK_PERIOD pesan, pesan ke-[ATTACK_START, ATTACK_END) didominasi spam. */
export const ATTACK_PERIOD = 260;
export const ATTACK_START = 45;
export const ATTACK_END = 105;
const SPAM_SHARE_NORMAL = 0.07;
const SPAM_SHARE_ATTACK = 0.85;

/**
 * "Kampanye hitam" terhadap produk kreator (hanya bila ada nama produk): sebagian pesan wajar diganti
 * pesan seputar produk, jauh lebih banyak di jendela [CAMPAIGN_START, CAMPAIGN_END) tiap ATTACK_PERIOD pesan
 * (sengaja tidak tumpang tindih dengan serangan spam judol).
 */
export const CAMPAIGN_START = 110;
export const CAMPAIGN_END = 160;
const BRAND_SHARE_NORMAL = 0.03;
const BRAND_SHARE_CAMPAIGN = 0.45;

export type BrandKind = "disparage" | "comparison" | "safe";

export interface MockProviderOptions {
  seed: number;
  startedAt: Date;
  /** Nama produk kreator; bila kosong, tidak ada pesan seputar produk. Harus sama sepanjang sesi. */
  brandTerms?: readonly string[];
  /** Jam yang dipakai provider; bisa dibatasi mesin (mis. saat kuota habis) atau diganti saat tes. */
  now?: () => Date;
}

/**
 * Aliran chat palsu yang DETERMINISTIK: pesan nomor n adalah fungsi murni dari (seed, n).
 * Karena itu riwayat feed bisa dibangkitkan ulang saat halaman dimuat ulang, dan beberapa tab
 * pada sesi yang sama selalu melihat pesan yang sama.
 */
export class MockProvider implements LiveChatProvider {
  private readonly seed: number;
  private readonly startedAt: Date;
  private readonly now: () => Date;
  private readonly brandTerms: readonly string[];

  constructor({ seed, startedAt, brandTerms = [], now = () => new Date() }: MockProviderOptions) {
    this.seed = seed;
    this.startedAt = startedAt;
    this.now = now;
    this.brandTerms = brandTerms.filter((t) => t.trim().length > 0);
  }

  static isCampaign(index: number): boolean {
    const phase = index % ATTACK_PERIOD;
    return phase >= CAMPAIGN_START && phase < CAMPAIGN_END;
  }

  /** Jenis pesan seputar produk di nomor ini, atau null (bukan pesan produk, atau pesan itu spam judol). */
  brandKindAt(index: number): BrandKind | null {
    if (this.brandTerms.length === 0 || this.isSpamAt(index)) return null;
    const rng = mulberry32(mixSeed(this.seed, index, 3));
    if (rng() >= (MockProvider.isCampaign(index) ? BRAND_SHARE_CAMPAIGN : BRAND_SHARE_NORMAL)) return null;
    const roll = rng();
    return roll < 0.4 ? "disparage" : roll < 0.7 ? "comparison" : "safe";
  }

  /** Waktu (ms sejak sesi mulai) pesan ke-`index` tiba. Monoton naik karena jitter < interval. */
  offsetMs(index: number): number {
    return index * BASE_INTERVAL_MS + Math.floor(mulberry32(mixSeed(this.seed, index, 1))() * JITTER_MS);
  }

  /** Jumlah pesan yang sudah tiba pada `elapsedMs`. */
  countAt(elapsedMs: number): number {
    if (elapsedMs < 0) return 0;
    let count = Math.floor(elapsedMs / BASE_INTERVAL_MS) + 1;
    while (count > 0 && this.offsetMs(count - 1) > elapsedMs) count--;
    while (this.offsetMs(count) <= elapsedMs) count++;
    return count;
  }

  static isAttack(index: number): boolean {
    const phase = index % ATTACK_PERIOD;
    return phase >= ATTACK_START && phase < ATTACK_END;
  }

  /** Label kebenaran dari generator (dipakai tes untuk mengukur akurasi engine). */
  private isSpamAt(index: number): boolean {
    const rng = mulberry32(mixSeed(this.seed, index, 2));
    return rng() < (MockProvider.isAttack(index) ? SPAM_SHARE_ATTACK : SPAM_SHARE_NORMAL);
  }

  groundTruth(index: number): "spam" | "brand" | "normal" {
    if (this.isSpamAt(index)) return "spam";
    const kind = this.brandKindAt(index);
    return kind === "disparage" || kind === "comparison" ? "brand" : "normal";
  }

  messageAt(index: number): LiveChatMessage {
    const rng = mulberry32(mixSeed(this.seed, index, 2));
    const share = MockProvider.isAttack(index) ? SPAM_SHARE_ATTACK : SPAM_SHARE_NORMAL;
    const isSpam = rng() < share;
    const publishedAt = new Date(this.startedAt.getTime() + this.offsetMs(index));
    const id = simMessageId(this.seed, index);

    if (isSpam) {
      // Akun spam yang itu-itu saja (sebaran condong ke awal daftar) agar eskalasi hapus → timeout → ban terlihat.
      const slot = Math.floor(rng() ** 2 * SPAMMER_NAMES.length);
      const text = disguise(pick(rng, SPAM_TEMPLATES)(rng), rng);
      return { id, index, authorId: `UCsimspam${slot}`, authorName: SPAMMER_NAMES[slot]!, text, publishedAt };
    }

    const brandKind = this.brandKindAt(index);
    if (brandKind) {
      const brng = mulberry32(mixSeed(this.seed, index, 4));
      const templates = brandKind === "disparage" ? BRAND_DISPARAGE : brandKind === "comparison" ? BRAND_COMPARISON : BRAND_SAFE;
      const text = pick(brng, templates)(pick(brng, this.brandTerms));
      if (brandKind === "safe") {
        const viewer = int(brng, 0, NORMAL_NAMES.length - 1);
        return { id, index, authorId: `UCsimviewer${viewer}`, authorName: NORMAL_NAMES[viewer]!, text, publishedAt };
      }
      const attacker = int(brng, 0, BRAND_ATTACKER_NAMES.length - 1);
      return { id, index, authorId: `UCsimbrand${attacker}`, authorName: BRAND_ATTACKER_NAMES[attacker]!, text, publishedAt };
    }

    const slot = int(rng, 0, NORMAL_NAMES.length - 1);
    const suffix = rng() < 0.15 ? ` ${pick(rng, ["🔥", "😂", "👍", "🙏", "💜"])}` : "";
    return {
      id,
      index,
      authorId: `UCsimviewer${slot}`,
      authorName: NORMAL_NAMES[slot]!,
      text: `${pick(rng, NORMAL_MESSAGES)}${suffix}`,
      publishedAt,
    };
  }

  async poll(cursor: number): Promise<PollResult> {
    const elapsed = this.now().getTime() - this.startedAt.getTime();
    const available = this.countAt(elapsed);
    const end = Math.min(available, cursor + MAX_MESSAGES_PER_POLL);
    const messages: LiveChatMessage[] = [];
    for (let i = Math.max(cursor, 0); i < end; i++) messages.push(this.messageAt(i));
    return { messages, nextCursor: Math.max(end, cursor), pollingIntervalMs: 700 };
  }
}
