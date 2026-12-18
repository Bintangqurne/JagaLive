/**
 * Normalisasi pesan live chat.
 *
 * Satu pesan diubah menjadi beberapa varian karena sebagian penyamaran ambigu
 * (angka 1 bisa berarti "i" atau "l"; "naga303" harus tetap "naga303"):
 *  - plain    : NFKC + huruf kecil, tanpa pembalikan penyamaran
 *  - decoded  : homoglyph/diakritik dilipat, leetspeak dibalik (1→i), huruf
 *               terpisah digabung ("g.a.c.o.r"), tautan tersamar dipulihkan
 *  - decoded-l: sama dengan decoded tetapi 1→l
 */

export const MAX_MESSAGE_LENGTH = 1000;

const STRIP_CHARS = /[​-‏‪-‮⁠-⁤﻿­︎️⃣]/g;

const HOMOGLYPHS: Record<string, string> = {
  // small caps
  ᴀ: "a", ʙ: "b", ᴄ: "c", ᴅ: "d", ᴇ: "e", ꜰ: "f", ɢ: "g", ʜ: "h", ɪ: "i", ᴊ: "j", ᴋ: "k", ʟ: "l", ᴍ: "m",
  ɴ: "n", ᴏ: "o", ᴘ: "p", ǫ: "q", ʀ: "r", ꜱ: "s", ᴛ: "t", ᴜ: "u", ᴠ: "v", ᴡ: "w", ʏ: "y", ᴢ: "z",
  // Cyrillic yang mirip huruf Latin
  а: "a", в: "b", с: "c", ԁ: "d", е: "e", һ: "h", і: "i", ј: "j", к: "k", м: "m", н: "h", о: "o", р: "p",
  ԛ: "q", ѕ: "s", т: "t", ѵ: "v", ԝ: "w", х: "x", у: "y", г: "r", п: "n", ѡ: "w", ӏ: "l", ԍ: "g", ԏ: "t",
  // Greek
  α: "a", β: "b", ε: "e", ι: "i", κ: "k", ν: "v", ο: "o", ρ: "p", τ: "t", υ: "u", χ: "x",
  // lain-lain
  ß: "ss", ø: "o", đ: "d", ł: "l", ı: "i",
  // Yunani/aksara lain yang dipakai bot judol bersama huruf bergaya ("𝓇σϻά ➃ᗪ")
  σ: "o", ϻ: "m", ω: "w", η: "n", λ: "a", δ: "d", ς: "s", ᗪ: "d", ᗩ: "a", ᗷ: "b", ᑕ: "c", ᗰ: "m", ᑎ: "n", ᑭ: "p", ᖇ: "r", ᑌ: "u", ᐯ: "v", ᗯ: "w",
  // huruf fonetik (IPA) yang mirip huruf Latin
  ɑ: "a", ɡ: "g", ɩ: "i", ɾ: "r", ɹ: "r", ʂ: "s", ʈ: "t", ɔ: "o", ʋ: "v", ɯ: "w", ɫ: "l", ɭ: "l", ɱ: "m", ɲ: "n", ʐ: "z",
};

/** Huruf dalam blok simbol yang tidak punya dekomposisi NFKC (huruf kotak/lingkaran/bendera). */
function foldSymbolLetter(codePoint: number): string | null {
  const ranges: [number, number][] = [
    [0x1f1e6, 0x1f1ff], // regional indicator
    [0x1f170, 0x1f189], // negative squared
    [0x1f150, 0x1f169], // negative circled
  ];
  for (const [start, end] of ranges) {
    if (codePoint >= start && codePoint <= end) return String.fromCharCode(97 + (codePoint - start));
  }
  return null;
}

/** Lipat Unicode "fancy" ke ASCII: fullwidth, matematis, small caps, homoglyph, diakritik. */
export function foldUnicode(input: string): string {
  const base = input.normalize("NFKC").replace(STRIP_CHARS, "").normalize("NFD").replace(/\p{M}/gu, "");
  let out = "";
  for (const char of base.toLowerCase()) {
    const cp = char.codePointAt(0)!;
    out += HOMOGLYPHS[char] ?? foldSymbolLetter(cp) ?? char;
  }
  return out.normalize("NFC");
}

const LEET: Record<string, string> = { "4": "a", "3": "e", "0": "o", "5": "s", "7": "t", "@": "a", $: "s" };

/** Token berupa angka+satuan (50jt, 10rb, 4d, …) tidak boleh dianggap leetspeak. */
const UNIT_TOKEN = /^\d+(?:rb|ribu|k|jt|juta|jutaan|m|x|d|jam|menit|detik|hari|bulan|tahun|kali|orang|persen|th)$/;

const TOKEN_RE = /[a-z0-9@$]+/g;

function decodeToken(token: string, oneAs: "i" | "l"): string {
  // Angka hanya diubah bila runtun angkanya ≤2 digit, sehingga "naga303" dan "x500" tidak rusak.
  return token.replace(/\d+|[@$]/g, (run) => {
    if (run.length > 2) return run;
    return [...run].map((c) => (c === "1" ? oneAs : (LEET[c] ?? c))).join("");
  });
}

function isDecodable(token: string): boolean {
  return /[a-z]/.test(token) && /[0-9@$]/.test(token) && !UNIT_TOKEN.test(token);
}

function decodeSymbols(text: string): string {
  return text.replace(/(?<=[a-z0-9])!(?=[a-z])/g, "i").replace(/(?<=[a-z0-9])\|(?=[a-z])/g, "l");
}

/** Balik leetspeak di dalam kata. `oneAs` menentukan arti angka 1 (ambigu: "i" atau "l"). */
export function decodeLeet(text: string, oneAs: "i" | "l"): string {
  return decodeSymbols(text).replace(TOKEN_RE, (token) => (isDecodable(token) ? decodeToken(token, oneAs) : token));
}

/**
 * Seperti decodeLeet, tetapi angka 1 diartikan per kata: dipilih "l" bila hasilnya memuat kata dari
 * `lexicon` (kata kunci judol), selain itu "i". Menangani pesan seperti "s1tus s10t" yang butuh keduanya.
 */
export function decodeLeetMixed(text: string, lexicon: ReadonlySet<string>): string {
  const inLexicon = (word: string) => {
    const sq = squeeze(word);
    return lexicon.has(sq) || [...lexicon].some((k) => k.length >= 4 && sq.includes(k));
  };
  return decodeSymbols(text).replace(TOKEN_RE, (token) => {
    if (!isDecodable(token)) return token;
    const asI = decodeToken(token, "i");
    const asL = decodeToken(token, "l");
    if (asI === asL) return asI;
    return inLexicon(asL) && !inLexicon(asI) ? asL : asI;
  });
}
const SEP = String.raw`(?:\s?[.\-_*|·•,:;~^+/\\]\s?|\s)`;
const SPACED_LETTERS = new RegExp(String.raw`(?<![a-z0-9])([a-z])(?:${SEP}[a-z])+(?![a-z0-9])`, "g");

/** "g.a.c.o.r" / "s l o t" → "gacor" / "slot". */
export function joinSpacedLetters(text: string): string {
  return text.replace(SPACED_LETTERS, (run) => run.replace(/[^a-z]/g, ""));
}

const TLD =
  "com|net|org|id|co|xyz|vip|bio|site|info|online|link|club|top|cc|me|ly|app|shop|live|win|bet|games|fun|pro|biz|store|click|icu|cfd|sbs|ink|one|asia|pw|tk|ml|ga|cf|gq|to|gg|io|ws|world|space|today|wiki|tech|buzz";
export const TLD_PATTERN = TLD;

/** "situs [dot] com", "bit . ly", "gacor4d(.)net" → "situs.com", "bit.ly", "gacor4d.net". */
export function deobfuscateLinks(text: string): string {
  return text
    .replace(/[。｡]/g, ".")
    .replace(/[[({<]\s*(?:\.|dot|titik)\s*[\])}>]/g, ".")
    .replace(new RegExp(String.raw`\s+(?:dot|titik)\s+(?=(?:${TLD})\b)`, "g"), ".")
    .replace(new RegExp(String.raw`([a-z0-9])\s*\.\s+(?=(?:${TLD})\b)`, "g"), "$1.")
    .replace(new RegExp(String.raw`([a-z0-9])\s+\.\s*(?=(?:${TLD})\b)`, "g"), "$1.");
}

/** Huruf yang sama berulang ≥3 kali dipadatkan menjadi 2 ("gacoooor" → "gacoor"). */
function limitRuns(text: string): string {
  return text.replace(/([a-z])\1{2,}/g, "$1$1");
}

function collapseSpaces(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** Padatkan semua huruf berulang jadi satu; dipakai untuk membandingkan kata kunci. */
export function squeeze(text: string): string {
  return text.replace(/([a-z])\1+/g, "$1");
}

export interface NormalizedVariant {
  id: "plain" | "decoded" | "decoded-l" | "decoded-mixed";
  text: string;
  /** Token hasil pemisahan spasi; karakter non-alfanumerik dibuang, huruf berulang dipadatkan. */
  tokens: string[];
  /** Seluruh teks tanpa karakter non-alfanumerik dan tanpa spasi (huruf berulang dipadatkan). */
  compact: string;
}

/** Bangun ulang token/compact dari teks (dipakai setelah bagian whitelist dipotong). */
export function toVariant(id: NormalizedVariant["id"], text: string): NormalizedVariant {
  const tokens = text
    .split(" ")
    .map((t) => squeeze(t.replace(/[^a-z0-9]/g, "")))
    .filter(Boolean);
  // Dipadatkan lagi setelah digabung: "slot terpercaya" → "sloterpercaya", sama seperti bentuk kata kuncinya.
  return { id, text, tokens, compact: squeeze(tokens.join("")) };
}

/**
 * Bangun varian ternormalisasi untuk sebuah pesan. Varian "decoded-l" dan "decoded-mixed"
 * hanya ada bila pesan memuat angka 1 yang berpengaruh; "decoded-mixed" butuh `lexicon`.
 */
export function normalizeVariants(message: string, lexicon?: ReadonlySet<string>): NormalizedVariant[] {
  const input = message.slice(0, MAX_MESSAGE_LENGTH);
  const folded = foldUnicode(input);
  const plain = collapseSpaces(limitRuns(input.normalize("NFKC").replace(STRIP_CHARS, "").toLowerCase()));

  const finish = (decodedText: string) => collapseSpaces(limitRuns(deobfuscateLinks(joinSpacedLetters(decodedText))));

  const variants: NormalizedVariant[] = [
    toVariant("plain", plain),
    toVariant("decoded", finish(decodeLeet(folded, "i"))),
  ];
  if (/1/.test(folded)) {
    const seen = new Set(variants.map((v) => v.text));
    const extras: [NormalizedVariant["id"], string][] = [["decoded-l", finish(decodeLeet(folded, "l"))]];
    if (lexicon) extras.push(["decoded-mixed", finish(decodeLeetMixed(folded, lexicon))]);
    for (const [id, text] of extras) {
      if (!seen.has(text)) {
        seen.add(text);
        variants.push(toVariant(id, text));
      }
    }
  }
  return variants;
}