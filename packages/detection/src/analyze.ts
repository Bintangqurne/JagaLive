import { SENSITIVITY_THRESHOLDS } from "@jagalive/shared";
import { detectBrandAttack } from "./brand";
import { DEFAULT_GLOBAL_RULES } from "./default-rules";
import { compileKeyword, keywordMatches, type CompiledKeyword } from "./keywords";
import { domainMatches, extractDomains } from "./links";
import { foldUnicode, MAX_MESSAGE_LENGTH, normalizeVariants, toVariant, type NormalizedVariant } from "./normalize";
import { isJudolTalk, WIN_CLAIM } from "./promo-context";
import { getCompiledRules, phraseToRegex } from "./rules";
import { siteBrands } from "./styled-brand";
import type { AnalysisContext, AnalysisResult, Signal } from "./types";

const LINK_BASE_STRENGTH = 0.3;
const OBFUSCATION_STRENGTH = 0.2;
const CHANNEL_BLACKLIST_STRENGTH = 0.95;
const STYLED_BRAND_STRENGTH = 0.85;
const PLAIN_BRAND_STRENGTH = 0.7;
/** Kekuatan sisa sinyal kata judol pada pesan yang membahas/mengecam judi: tidak cukup sendirian, tetapi tetap terlihat. */
const TALK_STRENGTH = 0.3;
/** Sinyal dari nama akun sedikit lebih lemah daripada sinyal yang sama pada isi pesan. */
const NAME_STRENGTH_FACTOR = 0.9;

const REPLY_MENTION = /^[\s\u200B]*@[\w.-]+\s+(?=\S)/;

/** Gabungkan kekuatan sinyal: peluang minimal satu sinyal benar (noisy-OR). */
export function combineScore(signals: readonly Pick<Signal, "strength">[]): number {
  const none = signals.reduce((acc, s) => acc * (1 - Math.min(Math.max(s.strength, 0), 1)), 1);
  return Math.round((1 - none) * 1000) / 1000;
}

function reputationStrength(count: number): number {
  if (count >= 10) return 0.85;
  if (count >= 5) return 0.7;
  if (count >= 3) return 0.55;
  return count >= 2 ? 0.4 : 0;
}

interface Found {
  signal: Signal;
  /** Varian yang menemukan sinyal ini. */
  variants: Set<NormalizedVariant["id"]>;
}

function emptyResult(threshold: number, normalized: string): AnalysisResult {
  return { isSpam: false, score: 0, layer: null, matchedRule: null, normalized, threshold, signals: [] };
}

/**
 * Analisis satu pesan live chat.
 *
 * Alur: normalisasi (beberapa varian) → whitelist (user & frasa dipotong dari teks) →
 * kata kunci + regex + tautan/domain → skor gabungan → bandingkan dengan ambang sensitivitas.
 * Fungsi ini sinkron dan tanpa efek samping; model ML opsional dipasang lewat `analyzeWithClassifier`.
 */
export function analyze(rawMessage: string, context: AnalysisContext): AnalysisResult {
  // Balasan "@didwd2131 sama-sama kak": nama akun yang dibalas bukan isi pesan.
  const message = rawMessage.replace(REPLY_MENTION, "");
  const threshold = SENSITIVITY_THRESHOLDS[context.sensitivity];
  const compiled = getCompiledRules(context.rules ?? DEFAULT_GLOBAL_RULES);
  const blockSuspicious = context.blockSuspiciousDomains !== false;

  const channelKeywords: CompiledKeyword[] = (context.channelBlacklist ?? [])
    .map((word) => compileKeyword(word, "channel"))
    .filter((k): k is CompiledKeyword => k !== null);
  const lexicon =
    channelKeywords.length === 0 ? compiled.lexicon : new Set([...compiled.lexicon, ...channelKeywords.map((k) => k.sq)]);

  const baseVariants = normalizeVariants(message, lexicon);
  const display = (baseVariants[1] ?? baseVariants[0])!.text;

  if (!message.trim()) return emptyResult(threshold, "");
  if (context.authorId && context.whitelistedUserIds?.includes(context.authorId)) {
    return emptyResult(threshold, display);
  }

  const channelAllow = (context.channelWhitelist ?? [])
    .map((phrase) => phraseToRegex(phrase))
    .filter((re): re is RegExp => re !== null);
  const allowRegexes = [...compiled.allowRegexes, ...channelAllow];

  const found = new Map<string, Found>();
  const add = (variantId: NormalizedVariant["id"], signal: Signal) => {
    const key = `${signal.layer}|${signal.rule}`;
    const existing = found.get(key);
    if (existing) {
      existing.variants.add(variantId);
      if (signal.strength > existing.signal.strength) existing.signal = signal;
    } else {
      found.set(key, { signal, variants: new Set([variantId]) });
    }
  };

  let anyLink = false;
  const perVariantSignals = new Map<NormalizedVariant["id"], Signal[]>();

  for (const base of baseVariants) {
    // Potong bagian yang dikecualikan (whitelist) sebelum mencocokkan, sehingga
    // "slot inventory gacor maxwin" tetap tertangkap lewat kata sisanya.
    let text = base.text;
    for (const re of allowRegexes) text = text.replace(re, " ");
    const variant = text === base.text ? base : toVariant(base.id, text.replace(/\s+/g, " ").trim());
    const local: Signal[] = [];
    const push = (signal: Signal) => {
      local.push(signal);
      add(variant.id, signal);
    };

    for (const { keyword, weight } of compiled.keywords) {
      if (keywordMatches(keyword, variant)) push({ layer: "KEYWORD", rule: keyword.pattern, strength: weight });
    }
    for (const keyword of channelKeywords) {
      if (keywordMatches(keyword, variant)) {
        push({ layer: "KEYWORD", rule: `blacklist channel: ${keyword.pattern}`, strength: CHANNEL_BLACKLIST_STRENGTH });
      }
    }
    for (const { pattern, re, weight } of compiled.regexes) {
      if (re.test(variant.text)) push({ layer: "REGEX", rule: pattern, strength: weight });
    }

    const domains = extractDomains(variant.text).filter(
      (d) => !compiled.allowDomains.some((allowed) => domainMatches(d, allowed)),
    );
    if (domains.length > 0) {
      anyLink = true;
      if (blockSuspicious) {
        for (const domain of domains) {
          for (const rule of compiled.domains) {
            if (domainMatches(domain, rule.pattern)) {
              push({ layer: "LINK", rule: `domain: ${rule.pattern}`, strength: rule.weight });
            }
          }
        }
        push({ layer: "LINK", rule: "tautan terdeteksi", strength: LINK_BASE_STRENGTH });
      }
    }
    if (context.brand) {
      const hit = detectBrandAttack(variant, context.brand);
      if (hit) push(hit.signal);
    }
    perVariantSignals.set(variant.id, local);
  }

  // Penonton yang membahas, mengecam, atau curhat soal judi memakai kata yang sama dengan promosi ("slot itu penipuan").
  // Tautan, daftar kata channel, merek, dan nama akun tetap dinilai penuh. Tidak berlaku bila kreator memilih Ketat.
  const protect = context.protectDiscussion ?? context.sensitivity !== "STRICT";
  const talk = protect && baseVariants.some((v) => v.id !== "plain" && isJudolTalk(v.text, baseVariants[0]!.text));
  if (talk) {
    const topics = [...found].filter(([, { signal }]) => (signal.layer === "KEYWORD" || signal.layer === "REGEX") && !signal.rule.startsWith("blacklist channel: "));
    topics.sort(([, a], [, b]) => b.signal.strength - a.signal.strength);
    topics.forEach(([key, entry], i) => {
      if (i > 0) found.delete(key);
      else entry.signal = { ...entry.signal, strength: Math.min(entry.signal.strength, TALK_STRENGTH) };
    });
  }

  // Nama situs dengan huruf Unicode bergaya ("𝗕𝗘𝗥𝗞𝗔𝗛𝟵𝟵"), kecuali yang di-whitelist. Nama berhuruf
  // biasa ("HOKI777") baru dihitung bila disertai klaim menang dan bukan pembahasan.
  const claimsWin = !talk && !message.includes("?") && WIN_CLAIM.test(foldUnicode(message.slice(0, MAX_MESSAGE_LENGTH)));
  for (const brand of siteBrands(message.slice(0, MAX_MESSAGE_LENGTH))) {
    if (!brand.gambling || !(brand.styled || claimsWin) || allowRegexes.some((re) => brand.name.replace(re, "") !== brand.name)) continue;
    add("decoded", { layer: "KEYWORD", rule: `nama situs${brand.styled ? " disamarkan" : ""}: ${brand.name}`, strength: brand.styled ? STYLED_BRAND_STRENGTH : PLAIN_BRAND_STRENGTH });
  }

  // Nama akun: bot judol sering memakai nama promosi ("GACOR_88_OFFICIAL") sambil mengirim pesan yang tampak biasa.
  if (context.authorName?.trim()) {
    for (const nameVariant of normalizeVariants(context.authorName, lexicon)) {
      const push = (layer: Signal["layer"], rule: string, strength: number) =>
        add(nameVariant.id, { layer, rule: `nama akun: ${rule}`, strength: Math.round(strength * NAME_STRENGTH_FACTOR * 1000) / 1000 });
      for (const { keyword, weight } of compiled.keywords) {
        if (keywordMatches(keyword, nameVariant)) push("KEYWORD", keyword.pattern, weight);
      }
      for (const keyword of channelKeywords) {
        if (keywordMatches(keyword, nameVariant)) push("KEYWORD", `blacklist channel: ${keyword.pattern}`, CHANNEL_BLACKLIST_STRENGTH);
      }
      for (const { pattern, re, weight } of compiled.regexes) {
        if (re.test(nameVariant.text)) push("REGEX", pattern, weight);
      }
      if (blockSuspicious) {
        for (const domain of extractDomains(nameVariant.text)) {
          for (const rule of compiled.domains) {
            if (domainMatches(domain, rule.pattern)) push("LINK", `domain: ${rule.pattern}`, rule.weight);
          }
        }
      }
    }
  }

  if (context.blockAllLinks && anyLink) {
    add("plain", { layer: "LINK", rule: "semua tautan diblokir", strength: 1 });
  }

  // Penyamaran: pola yang baru terlihat setelah normalisasi (huruf fancy, leetspeak, "[dot]") adalah sinyal tersendiri.
  const disguised = [...found.values()].some(
    ({ variants, signal }) =>
      signal.strength >= 0.3 && !variants.has("plain") && signal.layer !== "REPUTATION" && signal.layer !== "BRAND",
  );
  if (disguised) {
    add("decoded", { layer: "KEYWORD", rule: "penyamaran terdeteksi setelah normalisasi", strength: OBFUSCATION_STRENGTH });
  }

  // Reputasi hanya menambah bobot bila pesan sudah punya sinyal lain (bukan menghukum pesan netral).
  const reputation = reputationStrength(context.authorViolationCount ?? 0);
  if (reputation > 0 && !talk && [...found.values()].some(({ signal }) => signal.strength >= 0.15 && signal.layer !== "BRAND")) {
    add("plain", {
      layer: "REPUTATION",
      rule: `reputasi: ${context.authorViolationCount} pelanggaran lintas channel`,
      strength: reputation,
    });
  }

  const signals = [...found.values()].map((f) => f.signal).sort((a, b) => b.strength - a.strength);
  const score = combineScore(signals);
  const top = signals[0] ?? null;

  // Tampilkan teks dari varian yang paling "menjelaskan" skor.
  let best: { id: NormalizedVariant["id"]; score: number } = { id: "decoded", score: -1 };
  for (const [id, list] of perVariantSignals) {
    const variantScore = combineScore(list);
    if (variantScore > best.score || (variantScore === best.score && id === "decoded")) best = { id, score: variantScore };
  }
  const normalized = (baseVariants.find((v) => v.id === best.id) ?? baseVariants[1] ?? baseVariants[0])!.text;

  return {
    isSpam: score >= threshold,
    score,
    layer: top?.layer ?? null,
    matchedRule: top?.rule ?? null,
    normalized,
    threshold,
    signals,
  };
}
