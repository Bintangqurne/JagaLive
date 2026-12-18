import { FLOOD_ACCOUNTS, FLOOD_TEXTS, GRAY_MESSAGES, NAME_SPAM_ACCOUNTS } from "./mock-extra-data";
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
  TALK_MESSAGES,
} from "./mock-data";
import { simMessageId } from "./ids";
import { int, mixSeed, mulberry32, pick } from "./rng";
import type { LiveChatMessage, LiveChatProvider, PollResult } from "./provider";

/** Jarak rata-rata antar pesan (ms); tiap pesan diberi jitter kecil agar tidak terlalu seragam. */
export const BASE_INTERVAL_MS = 900;
const JITTER_MS = 600;
/** Batch dijaga kecil supaya satu transaksi pemrosesan tetap singkat; tumpukan panjang dikejar bertahap. */
const MAX_MESSAGES_PER_POLL = 150;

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

/**
 * Jenis pesan tambahan di luar spam judol biasa dan serangan merek:
 * - flood : jendela [FLOOD_START, FLOOD_END) memuat gelombang teks identik dari banyak akun (sebelum serangan spam).
 * - name  : akun bernama promosi judol dengan isi pesan wajar.
 * - gray  : pesan abu-abu yang hanya tertangkap penilai AI.
 * - talk  : penonton yang curhat atau mengecam judol (tidak boleh ditindak).
 */
export const FLOOD_START = 15;
export const FLOOD_END = 45;
const FLOOD_WAVE_LENGTH = 15;
const FLOOD_SHARE = 0.7;
const NAME_SHARE = 0.025;
const GRAY_SHARE = 0.025;
const TALK_SHARE = 0.08;
export type ExtraKind = "flood" | "name" | "gray" | "talk";

/** Ekor kecil agar kalimat wajar yang sama tidak sering muncul identik (chat sungguhan jarang kembar persis). */
const TAILS = ["", " wkwk", " ya kak", " nih", " bang", " dong", " sih", " banget", " hehe", " gan", " kak", " 😂", " 🔥", " 🙏"];
function varied(text: string, seed: number, index: number): string {
  const rng = mulberry32(mixSeed(seed, index, 7));
  const tail = rng() < 0.15 ? "" : pick(rng, TAILS);
  const lead = rng() < 0.25 ? pick(rng, ["btw ", "eh ", "oiya ", "wah ", "hmm ", "kak "]) : "";
  return `${lead}${text}${tail}`;
}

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

  /** Jenis pesan tambahan (banjir / nama akun / abu-abu) di nomor ini, atau null. */
  extraKindAt(index: number): ExtraKind | null {
    if (this.isSpamAt(index) || this.brandKindAt(index) !== null) return null;
    const rng = mulberry32(mixSeed(this.seed, index, 5));
    const phase = index % ATTACK_PERIOD;
    if (phase >= FLOOD_START && phase < FLOOD_END && rng() < FLOOD_SHARE) return "flood";
    const roll = rng();
    if (roll < NAME_SHARE) return "name";
    if (roll < NAME_SHARE + GRAY_SHARE) return "gray";
    if (roll < NAME_SHARE + GRAY_SHARE + TALK_SHARE) return "talk";
    return null;
  }

  groundTruth(index: number): "spam" | "brand" | "flood" | "name" | "gray" | "talk" | "normal" {
    if (this.isSpamAt(index)) return "spam";
    const brand = this.brandKindAt(index);
    if (brand === "disparage" || brand === "comparison") return "brand";
    return this.extraKindAt(index) ?? "normal";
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

    const extra = this.extraKindAt(index);
    if (extra) {
      const erng = mulberry32(mixSeed(this.seed, index, 6));
      if (extra === "flood") {
        // Satu teks per gelombang; akun bergantian supaya akun yang sama tidak berturut-turut.
        const wave = Math.floor((index % ATTACK_PERIOD - FLOOD_START) / FLOOD_WAVE_LENGTH) + 2 * Math.floor(index / ATTACK_PERIOD);
        const account = (index * 5 + wave * 3) % FLOOD_ACCOUNTS.length;
        return { id, index, authorId: `UCsimflood${account}`, authorName: FLOOD_ACCOUNTS[account]!, text: FLOOD_TEXTS[wave % FLOOD_TEXTS.length]!, publishedAt };
      }
      if (extra === "name") {
        const account = int(erng, 0, NAME_SPAM_ACCOUNTS.length - 1);
        return { id, index, authorId: `UCsimname${account}`, authorName: NAME_SPAM_ACCOUNTS[account]!, text: varied(pick(erng, NORMAL_MESSAGES), this.seed, index), publishedAt };
      }
      const viewer = int(erng, 0, NORMAL_NAMES.length - 1);
      return { id, index, authorId: `UCsimviewer${viewer}`, authorName: NORMAL_NAMES[viewer]!, text: pick(erng, extra === "talk" ? TALK_MESSAGES : GRAY_MESSAGES), publishedAt };
    }

    const slot = int(rng, 0, NORMAL_NAMES.length - 1);
    const suffix = rng() < 0.15 ? ` ${pick(rng, ["🔥", "😂", "👍", "🙏", "💜"])}` : "";
    return {
      id,
      index,
      authorId: `UCsimviewer${slot}`,
      authorName: NORMAL_NAMES[slot]!,
      text: `${varied(pick(rng, NORMAL_MESSAGES), this.seed, index)}${suffix}`,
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
