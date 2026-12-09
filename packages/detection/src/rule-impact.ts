import { analyze } from "./analyze";
import { NORMAL_MESSAGES, SPAM_MESSAGES } from "./corpus";
import type { Rule } from "./types";

/**
 * Dampak perubahan aturan global pada korpus uji: pesan spam yang jadi LOLOS dan pesan wajar yang jadi TERJARING.
 * Dipakai sebelum admin menyimpan aturan, supaya satu aturan yang terlalu luas (mis. pengecualian "." atau kata
 * blokir "bang") tidak diam-diam mematikan deteksi atau menghapus obrolan wajar di semua channel.
 */

export interface RuleImpact {
  spamTotal: number;
  normalTotal: number;
  newlyMissedSpam: string[];
  newlyFlaggedNormal: string[];
}

/**
 * Obrolan sehari-hari tambahan khusus untuk menilai aturan blokir: kata umum ("halo", "bang", "kak", …) muncul minimal
 * dua kali, sehingga aturan blokir atas satu kata umum selalu ditolak.
 */
const COMMON_CHAT: readonly string[] = [
  "halo kak, salam dari Surabaya",
  "halo semuanya, baru join nih",
  "hai bang apa kabar",
  "hai kak lagi main apa",
  "pagi kak semangat livenya",
  "malam bang semangat terus",
  "bang main game apa hari ini",
  "kak besok live jam berapa",
  "live nya lancar kak, gambar jernih",
  "kapan live lagi bang",
  "gas terus bang jangan kasih kendor",
  "gas kak lanjut ronde dua",
  "mantap kak keren banget",
  "keren bang mainnya rapi",
  "wkwk lucu banget kak",
  "wkwk kocak abis bang",
  "makasih kak udah dibacain",
  "makasih bang infonya",
  "ini game baru ya kak",
  "game ini berat gak di HP",
  "main bareng yuk bang",
  "main rank dong kak",
  "menang lagi bang, gokil",
  "menang terus tim kita",
  "daftar turnamennya di mana kak",
  "daftar lagunya boleh dibagi gak",
  "link grup komunitas ada gak bang",
  "link setup PC nya dong kak",
  "bonus chapter nya seru banget",
  "bonus level ini susah ya",
  "deposit galon di kos mahal ya wkwk",
  "jangan lupa like dan subscribe ya",
  "jangan lupa makan bang",
  "hari ini hujan terus di sini",
  "hari ini ulang tahunku kak",
];

const normalSamples = (): readonly string[] => [...NORMAL_MESSAGES, ...COMMON_CHAT];

/** Jumlah contoh terdampak yang membuat aturan ditolak (satu contoh masih bisa kebetulan). */
export const RULE_IMPACT_LIMIT = 2;

const isSpam = (text: string, rules: readonly Rule[]) => analyze(text, { sensitivity: "NORMAL", rules }).isSpam;

export function ruleImpact(before: readonly Rule[], after: readonly Rule[]): RuleImpact {
  return {
    spamTotal: SPAM_MESSAGES.length,
    normalTotal: normalSamples().length,
    newlyMissedSpam: SPAM_MESSAGES.filter((text) => isSpam(text, before) && !isSpam(text, after)),
    newlyFlaggedNormal: normalSamples().filter((text) => !isSpam(text, before) && isSpam(text, after)),
  };
}

/** Pesan penolakan untuk admin, atau null bila dampaknya masih wajar. */
export function ruleImpactError(impact: RuleImpact): string | null {
  const flagged = impact.newlyFlaggedNormal;
  if (flagged.length >= RULE_IMPACT_LIMIT) {
    return `Aturan ini terlalu luas: ${flagged.length} dari ${impact.normalTotal} contoh pesan wajar ikut terjaring (mis. "${flagged[0]}"). Pakai pola yang lebih spesifik atau turunkan bobotnya.`;
  }
  const missed = impact.newlyMissedSpam;
  if (missed.length >= RULE_IMPACT_LIMIT) {
    return `Pengecualian ini terlalu luas: ${missed.length} dari ${impact.spamTotal} contoh spam jadi lolos (mis. "${missed[0]}"). Pakai frasa yang lebih spesifik.`;
  }
  return null;
}

/**
 * Pengecualian (ALLOW) yang polanya sendiri muncul di contoh spam, mis. "slot" atau "rtp live". Contohnya mungkin masih
 * terjaring oleh aturan lain, tetapi pesan serupa di luar contoh akan lolos, jadi ditolak walau baru satu contoh.
 */
export function allowTooBroad(rule: Rule): string | null {
  if (rule.effect !== "ALLOW") return null;
  const asBlock: Rule = { pattern: rule.pattern, type: rule.type, effect: "BLOCK", weight: 1 };
  const matched = SPAM_MESSAGES.filter((text) => isSpam(text, [asBlock]) && !isSpam(text, []));
  return matched.length > 0
    ? `Pengecualian ini terlalu luas: polanya muncul di ${matched.length} contoh spam (mis. "${matched[0]}"). Pakai frasa yang lebih spesifik.`
    : null;
}
