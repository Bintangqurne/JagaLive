import { foldUnicode, squeeze, type NormalizedVariant } from "./normalize";

export type KeywordMode = "global" | "channel";

export interface CompiledKeyword {
  /** Pola asli, ditampilkan sebagai alasan deteksi. */
  pattern: string;
  /** Bentuk terlipat dan dipadatkan (tanpa spasi/simbol, huruf berulang jadi satu). */
  sq: string;
  /** Kata-kata penyusun frasa; kosong bila pola hanya satu kata. */
  words: string[];
  mode: KeywordMode;
}

export function compileKeyword(pattern: string, mode: KeywordMode): CompiledKeyword | null {
  const sq = squeeze(foldUnicode(pattern).replace(/[^a-z0-9]/g, ""));
  const parts = foldUnicode(pattern)
    .split(/\s+/)
    .map((word) => squeeze(word.replace(/[^a-z0-9]/g, "")))
    .filter(Boolean);
  return sq.length >= 2 ? { pattern, sq, words: parts.length > 1 ? parts : [], mode } : null;
}

/** Kata berpanjang pendek hanya cocok sebagai token utuh (opsional diikuti angka, mis. "slot88"). */
function matchesAsToken(tokens: readonly string[], sq: string): boolean {
  return tokens.some((t) => t === sq || (t.startsWith(sq) && /^\d{1,4}$/.test(t.slice(sq.length))));
}

/**
 * Kata 5–6 huruf boleh berada di dalam gabungan ("slotgacor", "gacor88", "rajagacor"),
 * tetapi sisa huruf di sekitarnya harus kosong, angka, atau cukup panjang (≥4) untuk menjadi kata sendiri.
 * Ini mencegah "bandara" terbaca sebagai "bandar".
 */
function matchesBounded(tokens: readonly string[], sq: string): boolean {
  const ok = (rest: string) => rest === "" || /^\d+$/.test(rest) || rest.length >= 4;
  return tokens.some((token) => {
    let from = 0;
    for (let i = token.indexOf(sq, from); i !== -1; i = token.indexOf(sq, from)) {
      if (ok(token.slice(0, i)) && ok(token.slice(i + sq.length))) return true;
      from = i + 1;
    }
    return false;
  });
}

/** Frasa pendek ("hari ini") cocok bila kata-katanya muncul berurutan sebagai token utuh. */
function matchesPhrase(tokens: readonly string[], words: readonly string[]): boolean {
  return tokens.some((_, start) => words.every((word, offset) => tokens[start + offset] === word));
}

export function keywordMatches(keyword: CompiledKeyword, variant: NormalizedVariant): boolean {
  const { sq, words, mode } = keyword;
  if (words.length > 0 && matchesPhrase(variant.tokens, words)) return true;
  const substringFrom = mode === "channel" ? 5 : 7;
  if (sq.length >= substringFrom) return variant.compact.includes(sq);
  if (mode === "global" && sq.length >= 5) return matchesBounded(variant.tokens, sq);
  return matchesAsToken(variant.tokens, sq);
}
