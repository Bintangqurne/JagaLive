import { DEFAULT_GLOBAL_RULES } from "@jagalive/detection";
import { describe, expect, it } from "vitest";

import { regexPerformanceIssue } from "./regex-safety";

describe("regexPerformanceIssue", () => {
  it("menghentikan dan menolak regex eksponensial tanpa membuat proses macet", () => {
    const started = Date.now();
    expect(regexPerformanceIssue("(a+)+$")).toMatch(/terlalu lambat/);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  it("menolak regex yang melambat secara polinomial pada pesan panjang", () => {
    expect(regexPerformanceIssue(".*.*.*x")).toMatch(/terlalu lambat/);
    expect(regexPerformanceIssue("\\s*\\s*\\s*\\s*$")).toMatch(/terlalu lambat/);
  });

  it("menerima semua regex bawaan dan pola wajar", () => {
    for (const rule of DEFAULT_GLOBAL_RULES.filter((r) => r.type === "REGEX")) {
      expect(regexPerformanceIssue(rule.pattern), rule.pattern).toBeNull();
    }
    expect(regexPerformanceIssue("slot\\s*gacor\\s*\\d+")).toBeNull();
  });

  it("melaporkan regex yang tidak valid", () => {
    expect(regexPerformanceIssue("(abc")).toMatch(/tidak valid/);
  });
});
