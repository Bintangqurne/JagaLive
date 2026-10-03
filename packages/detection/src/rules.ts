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
