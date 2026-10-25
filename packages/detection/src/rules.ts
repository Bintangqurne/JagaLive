import { compileKeyword, type CompiledKeyword } from "./keywords";
import { foldUnicode } from "./normalize";
import type { Rule } from "./types";

const MAX_PATTERN_LENGTH = 300;

export interface CompiledRegex {
  pattern: string;
  re: RegExp;
  weight: number;
}

export interface CompiledDomain {
  pattern: string;
  weight: number;
}

export interface CompiledKeywordRule {
  keyword: CompiledKeyword;
  weight: number;
}

export interface CompiledRules {
  keywords: CompiledKeywordRule[];
  regexes: CompiledRegex[];
  domains: CompiledDomain[];
  /** Regex global (flag g) untuk memotong bagian yang dikecualikan dari teks. */
  allowRegexes: RegExp[];
  allowDomains: string[];
  /** Kata kunci terlipat (≥4 huruf); dipakai memilih arti angka 1 saat membalik leetspeak. */
  lexicon: Set<string>;
}

/** Pengulang regex pada posisi `at`: panjangnya dan apakah ia bisa mengulang lebih dari sekali. */
function quantifierAt(pattern: string, at: number): { length: number; repeats: boolean } | null {
  const char = pattern[at];
  const lazy = pattern[at + 1] === "?" ? 1 : 0;
  if (char === "*" || char === "+") return { length: 1 + lazy, repeats: true };
  if (char === "?") return { length: 1 + lazy, repeats: false };
  if (char !== "{") return null;
  const match = /^\{(\d+)(,(\d*))?\}\??/.exec(pattern.slice(at));
  if (!match) return null; // "{" biasa, bukan pengulang
  const max = match[2] === undefined ? Number(match[1]) : match[3] === "" ? Infinity : Number(match[3]);
  return { length: match[0].length, repeats: max > 1 };
}

/**
 * Pemeriksaan statis pola yang bisa membuat mesin regex "macet" (backtracking eksponensial) pada pesan tertentu:
 * kelompok yang diulang (`+`, `*`, `{n,}`) padahal di dalamnya ada pengulang atau alternatif lain, misalnya
 * `(a+)+`, `(\w+\s?)*`, `(a|aa)+`; serta backreference (`\1`). Satu aturan seperti itu cukup untuk membuat
 * setiap pemeriksaan pesan menggantung, jadi ditolak sejak disimpan.
 */
export function regexSafetyIssue(pattern: string): string | null {
  const stack = [{ quantified: false, alternation: false }];
  let i = 0;
  while (i < pattern.length) {
    const char = pattern[i];
    if (char === "(") {
      stack.push({ quantified: false, alternation: false });
      i++;
      if (pattern[i] === "?") {
        i++;
        if (pattern[i] === "<" && pattern[i + 1] !== "=" && pattern[i + 1] !== "!") {
          const close = pattern.indexOf(">", i); // (?<nama>
          i = close === -1 ? pattern.length : close + 1;
        } else {
          i += pattern[i] === "<" ? 2 : 1; // (?<= (?<! atau (?: (?= (?!
        }
      }
      continue;
    }
    if (char === ")") {
      const group = stack.length > 1 ? stack.pop()! : { quantified: false, alternation: false };
      const parent = stack[stack.length - 1]!;
      i++;
      const quantifier = quantifierAt(pattern, i);
      if (quantifier) {
        if (quantifier.repeats && (group.quantified || group.alternation)) {
          return "Regex berisiko membuat sistem macet: kelompok yang diulang berisi pengulang atau pilihan lain, misalnya (a+)+ atau (a|aa)+. Tulis ulang tanpa pengulangan bersarang, mis. [ab]+ sebagai ganti (a|b)+.";
        }
        parent.quantified = true;
        i += quantifier.length;
      }
      if (group.quantified) parent.quantified = true;
      if (group.alternation) parent.alternation = true;
      continue;
    }
    if (char === "|") {
      stack[stack.length - 1]!.alternation = true;
      i++;
      continue;
    }
    if (char === "\\") {
      const next = pattern[i + 1] ?? "";
      if (/[1-9]/.test(next) || next === "k") return "Regex tidak boleh memakai backreference (\\1, \\k<nama>).";
      i += 2;
    } else if (char === "[") {
      i++;
      if (pattern[i] === "^") i++;
      if (pattern[i] === "]") i++; // "]" pertama di dalam kelas adalah huruf biasa
      while (i < pattern.length && pattern[i] !== "]") i += pattern[i] === "\\" ? 2 : 1;
      i++;
    } else {
      i++;
    }
    // Pengulang setelah satu atom (huruf, escape, atau kelas karakter).
    const quantifier = quantifierAt(pattern, i);
    if (quantifier) {
      stack[stack.length - 1]!.quantified = true;
      i += quantifier.length;
    }
  }
  return null;
}

/** Periksa sebuah aturan; mengembalikan pesan kesalahan atau null bila valid. */
export function validateRule(rule: Pick<Rule, "pattern" | "type">): string | null {
  const pattern = rule.pattern.trim();
  if (!pattern) return "Pola tidak boleh kosong.";
  if (pattern.length > MAX_PATTERN_LENGTH) return `Pola terlalu panjang (maks. ${MAX_PATTERN_LENGTH} karakter).`;
  if (rule.type === "REGEX") {
    try {
      new RegExp(pattern, "i");
    } catch (error) {
      return `Regex tidak valid: ${(error as Error).message}`;
    }
    const unsafe = regexSafetyIssue(pattern);
    if (unsafe) return unsafe;
  }
  if (rule.type === "KEYWORD" && !compileKeyword(pattern, "global")) return "Kata kunci minimal 2 karakter huruf/angka.";
  if (rule.type === "DOMAIN" && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(pattern)) return "Domain tidak valid (contoh: bit.ly).";
  return null;
}

/** Ubah frasa biasa menjadi regex yang cocok pada batas kata, spasi fleksibel. */
export function phraseToRegex(phrase: string): RegExp | null {
  const words = foldUnicode(phrase)
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z0-9]/g, ""))
    .filter(Boolean);
  if (words.length === 0) return null;
  return new RegExp(`(?<![a-z0-9])${words.join("\\s+")}(?![a-z0-9])`, "gi");
}

export function compileRules(rules: readonly Rule[]): CompiledRules {
  const out: CompiledRules = { keywords: [], regexes: [], domains: [], allowRegexes: [], allowDomains: [], lexicon: new Set() };

  for (const rule of rules) {
    if (rule.isActive === false || validateRule(rule) !== null) continue;
    const pattern = rule.pattern.trim();
    const allow = rule.effect === "ALLOW";

    if (rule.type === "REGEX") {
      if (allow) out.allowRegexes.push(new RegExp(pattern, "gi"));
      else out.regexes.push({ pattern, re: new RegExp(pattern, "i"), weight: rule.weight });
    } else if (rule.type === "KEYWORD") {
      if (allow) {
        const phrase = phraseToRegex(pattern);
        if (phrase) out.allowRegexes.push(phrase);
      } else {
        const keyword = compileKeyword(pattern, "global");
        if (keyword) {
          out.keywords.push({ keyword, weight: rule.weight });
          if (keyword.sq.length >= 4) out.lexicon.add(keyword.sq);
        }
      }
    } else {
      const domain = pattern.toLowerCase();
      if (allow) out.allowDomains.push(domain);
      else out.domains.push({ pattern: domain, weight: rule.weight });
    }
  }
  return out;
}

const cache = new WeakMap<readonly Rule[], CompiledRules>();

/** Kompilasi sekali per daftar aturan (daftar yang sama dipakai ulang untuk tiap pesan). */
export function getCompiledRules(rules: readonly Rule[]): CompiledRules {
  let compiled = cache.get(rules);
  if (!compiled) {
    compiled = compileRules(rules);
    cache.set(rules, compiled);
  }
  return compiled;
}
