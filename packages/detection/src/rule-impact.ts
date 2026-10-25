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

/** Jumlah contoh terdampak yang membuat aturan ditolak (satu contoh masih bisa kebetulan). */
export const RULE_IMPACT_LIMIT = 2;

const isSpam = (text: string, rules: readonly Rule[]) => analyze(text, { sensitivity: "NORMAL", rules }).isSpam;

export function ruleImpact(before: readonly Rule[], after: readonly Rule[]): RuleImpact {
  return {
    spamTotal: SPAM_MESSAGES.length,
    normalTotal: NORMAL_MESSAGES.length,
    newlyMissedSpam: SPAM_MESSAGES.filter((text) => isSpam(text, before) && !isSpam(text, after)),
    newlyFlaggedNormal: NORMAL_MESSAGES.filter((text) => !isSpam(text, before) && isSpam(text, after)),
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
