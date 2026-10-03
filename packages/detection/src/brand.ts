import { compileKeyword, keywordMatches, type CompiledKeyword } from "./keywords";
import { toVariant, type NormalizedVariant } from "./normalize";
import type { BrandOptions, Signal } from "./types";

/**
 * Perlindungan merek ("anti black campaign"): menandai pesan yang menyebut nama produk kreator
 * bersama hinaan atau perbandingan dengan produk lain. Pesan netral dan pujian tidak disentuh.
 *
 * Pesan dipecah menjadi klausa (batas: titik, titik koma, baris baru, dan kata "tapi/sedangkan/padahal");
 * nama produk dan petunjuknya harus berada di klausa yang sama, sehingga
 * "RakaGear bagus. Kopi itu jelek." tidak dianggap menghina RakaGear.
 */

export const BRAND_DISPARAGE_STRENGTH = 0.92;
export const BRAND_COMPARISON_STRENGTH = 0.88;

const NEGATORS = new Set(["ga", "gak", "nggak", "ngga", "enggak", "tidak", "tak", "bukan", "kagak", "gk", "ngak", "nga", "belum"]);

const SOFTENERS = new Set(["terlalu", "begitu", "sebegitu", "sama", "sekali", "juga", "separah", "seburuk"]);

const word = (alternatives: string) => new RegExp(String.raw`(?<![a-z0-9])(?:${alternatives})(?![a-z0-9])`);

/** Kata bernada buruk. Bila didahului negasi ("ga jelek"), kata ini justru bukan hinaan. */
const NEGATIVE_WORDS = word(
  [
    "jelek", "sampah", "busuk", "abal", "abalabal", "murahan", "norak", "payah", "buruk", "bobrok", "zonk", "ampas",
    "nipu", "tipu", "menipu", "ditipu", "tertipu", "penipu", "penipuan", "scam", "scammer", "bohong", "bohongan", "hoax",
    "kapok", "nyesel", "menyesal", "rugi", "boikot", "kemahalan", "overprice", "overpriced", "ancur", "hancur",
    "rusak", "cacat", "palsu", "tiruan", "mengecewakan", "gagal",
  ].join("|"),
);

/** Ungkapan yang selalu bernada buruk, termasuk ajakan menjauhi produk. */
const NEGATIVE_PHRASES = word(
  [
    String.raw`jangan\s+(?:beli|pake|pakai|percaya|tertipu|mau|dipake|dibeli|gunain|gunakan)`,
    String.raw`(?:tidak|ga|gak|nggak|ngga|enggak|bukan)\s+(?:worth(?:\s+it)?|layak|bagus|keren|recommended|rekomen|bermutu|berkualitas|awet|aman|oke|bener|benar|asli|original)`,
    String.raw`(?:hati\s*hati|waspada)\s+(?:sama|dengan|terhadap)`,
  ].join("|"),
);

/** Petunjuk perbandingan dengan produk lain. */
const COMPARISON_CUES = word(
  [
    "vs", "versus", "dibanding", "dibandingkan", "dibandingin", "bandingin", "membandingkan", "ketimbang",
    "mending", "mendingan", "bagusan", "unggul", "kalahin", "saingan", "pesaing", "kompetitor",
    String.raw`kalah\s+(?:sama|dari|jauh|telak)`,
    String.raw`menang\s+(?:lawan|dari|dibanding)`,
    String.raw`lebih\s+(?:bagus|baik|murah|mahal|oke|mantap|keren|unggul|worth|awet|berkualitas|hemat|cepat|ringan)`,
  ].join("|"),
);

// "!" dan "?" sengaja bukan batas klausa: sering hanya penekanan ("penipu! RakaGear cuma ngibul").
const CLAUSE_SPLIT = /[.;\n]+|\s+(?:tapi|tetapi|sedangkan|padahal|namun)\s+/;

interface BrandHit {
  signal: Signal;
}

function compileTerms(terms: readonly string[]): CompiledKeyword[] {
  return terms.map((term) => compileKeyword(term, "channel")).filter((k): k is CompiledKeyword => k !== null);
}

/** Apakah kata bernada buruk pada `index` dinegasikan oleh kata tepat di depannya ("ga jelek", "bukan penipu")? */
function isNegated(text: string, matchIndex: number): boolean {
  const before = text.slice(0, matchIndex).trimEnd().split(" ");
  let previous = before.pop() ?? "";
  // Pelembut di antara negasi dan kata ("ga terlalu jelek") tidak mengubah artinya.
  if (SOFTENERS.has(previous)) previous = before.pop() ?? "";
  return NEGATORS.has(previous);
}

function findDisparagement(text: string): string | null {
  const phrase = NEGATIVE_PHRASES.exec(text);
  if (phrase) return phrase[0];

  const global = new RegExp(NEGATIVE_WORDS.source, "g");
  for (let match = global.exec(text); match; match = global.exec(text)) {
    if (!isNegated(text, match.index)) return match[0];
  }
  return null;
}

/**
 * Periksa satu varian pesan. Mengembalikan sinyal terkuat (hinaan lebih kuat daripada perbandingan)
 * atau null bila tidak ada serangan terhadap merek.
 */
export function detectBrandAttack(variant: NormalizedVariant, options: BrandOptions): BrandHit | null {
  const terms = compileTerms(options.terms);
  if (terms.length === 0) return null;
  const disparage = options.disparage !== false;
  const comparison = options.comparison !== false;
  if (!disparage && !comparison) return null;

  let best: Signal | null = null;
  for (const raw of variant.text.split(CLAUSE_SPLIT)) {
    const clause = raw.replace(/\s+/g, " ").trim();
    if (!clause) continue;
    const clauseVariant = toVariant(variant.id, clause);
    const term = terms.find((t) => keywordMatches(t, clauseVariant));
    if (!term) continue;

    if (disparage) {
      const cue = findDisparagement(clause);
      if (cue) {
        const signal: Signal = { layer: "BRAND", rule: `merek ${term.pattern}: hinaan "${cue}"`, strength: BRAND_DISPARAGE_STRENGTH };
        if (!best || signal.strength > best.strength) best = signal;
      }
    }
    if (comparison && !best) {
      const cue = COMPARISON_CUES.exec(clause);
      if (cue) best = { layer: "BRAND", rule: `merek ${term.pattern}: perbandingan "${cue[0]}"`, strength: BRAND_COMPARISON_STRENGTH };
    }
  }
  return best ? { signal: best } : null;
}
