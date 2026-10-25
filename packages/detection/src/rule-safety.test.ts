import { describe, expect, it } from "vitest";

import { DEFAULT_GLOBAL_RULES } from "./default-rules";
import { ruleImpact, ruleImpactError } from "./rule-impact";
import { regexSafetyIssue, validateRule } from "./rules";
import type { Rule } from "./types";

describe("regexSafetyIssue", () => {
  it.each([
    "(a+)+$",
    "(\\w+\\s?)*$",
    "(a|aa)+",
    "(?:slot|toto)*x",
    "((ab)*c)+",
    "(x+x+)+y",
    "(a|b){2,}",
    "(.*a){12}",
    "((a|b)c)+",
    "(?<huruf>a+)+",
  ])("menolak pola eksponensial %s", (pattern) => {
    expect(regexSafetyIssue(pattern)).not.toBeNull();
  });

  it("menolak backreference", () => {
    expect(regexSafetyIssue("(a)\\1")).toMatch(/backreference/);
    expect(regexSafetyIssue("(?<x>a)\\k<x>")).toMatch(/backreference/);
  });

  it.each([
    "slot\\s*gacor",
    "(depo|deposit)\\s*\\d+\\s*(rb|ribu|k)",
    "tele(gram)?",
    "(aku|saya|gw)?",
    "[a-z0-9-]*(slot|toto)\\d{2,4}\\b",
    "(ab){2}",
    "(?<![a-z0-9])gacor(?![a-z0-9])",
    "[(+*]+",
    "a{2,3}b",
    "x{",
  ])("menerima pola wajar %s", (pattern) => {
    expect(regexSafetyIssue(pattern)).toBeNull();
  });

  it("semua aturan bawaan lolos validasi", () => {
    for (const rule of DEFAULT_GLOBAL_RULES) expect(validateRule(rule), rule.pattern).toBeNull();
  });

  it("validateRule ikut menolak regex berbahaya", () => {
    expect(validateRule({ pattern: "(a+)+$", type: "REGEX" })).not.toBeNull();
  });
});

describe("ruleImpact", () => {
  const base: readonly Rule[] = DEFAULT_GLOBAL_RULES;

  it("menolak pengecualian yang meloloskan semua spam", () => {
    const after = [...base, { pattern: ".", type: "REGEX", effect: "ALLOW", weight: 1 } satisfies Rule];
    const impact = ruleImpact(base, after);
    expect(impact.newlyMissedSpam.length).toBeGreaterThan(10);
    expect(ruleImpactError(impact)).toMatch(/Pengecualian ini terlalu luas/);
  });

  it("menolak pengecualian kata inti judol", () => {
    const after = [...base, { pattern: "maxwin", type: "KEYWORD", effect: "ALLOW", weight: 1 } satisfies Rule];
    expect(ruleImpactError(ruleImpact(base, after))).toMatch(/contoh spam jadi lolos/);
  });

  it("menolak kata blokir yang menjaring obrolan wajar", () => {
    const after = [...base, { pattern: "bang", type: "KEYWORD", effect: "BLOCK", weight: 1 } satisfies Rule];
    expect(ruleImpactError(ruleImpact(base, after))).toMatch(/contoh pesan wajar ikut terjaring/);
  });

  it("menerima aturan yang spesifik", () => {
    const block = [...base, { pattern: "pulau777", type: "KEYWORD", effect: "BLOCK", weight: 0.9 } satisfies Rule];
    const allow = [...base, { pattern: "slot inventory penuh", type: "KEYWORD", effect: "ALLOW", weight: 1 } satisfies Rule];
    expect(ruleImpactError(ruleImpact(base, block))).toBeNull();
    expect(ruleImpactError(ruleImpact(base, allow))).toBeNull();
  });
});
