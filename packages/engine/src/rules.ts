import { prisma } from "@jagalive/db";
import { DEFAULT_GLOBAL_RULES, type Rule } from "@jagalive/detection";

import { regexPerformanceIssue } from "./regex-safety";

/**
 * Aturan deteksi global dari tabel GlobalRule (yang aktif), dengan cache singkat supaya tiap batch
 * pesan tidak membaca database. Admin yang mengubah aturan memanggil `invalidateRulesCache()`;
 * proses lain (instance server, worker) mengikuti setelah TTL habis. Bila tabel kosong, dipakai aturan bawaan paket.
 */

const TTL_MS = 30_000;
let cache: { at: number; rules: readonly Rule[] } | null = null;

/** Pola bawaan sudah diuji kecepatannya di unit test, jadi tidak perlu diuji ulang saat dimuat. */
const BUILT_IN_PATTERNS = new Set(DEFAULT_GLOBAL_RULES.map((rule) => rule.pattern));

type RuleRow = { pattern: string; type: Rule["type"]; effect: Rule["effect"]; weight: number; note: string | null };

/** Baris tabel → aturan engine, dengan aturan bawaan sebagai cadangan bila tidak ada baris aktif (sama seperti saat dimuat). */
export function effectiveRules(rows: readonly RuleRow[]): readonly Rule[] {
  return rows.length > 0
    ? rows.map((r) => ({ pattern: r.pattern, type: r.type, effect: r.effect, weight: r.weight, note: r.note ?? undefined }))
    : DEFAULT_GLOBAL_RULES;
}

export async function getActiveRules(now = Date.now()): Promise<readonly Rule[]> {
  if (cache && now - cache.at < TTL_MS) return cache.rules;
  const rows = await prisma.globalRule.findMany({
    where: { isActive: true },
    select: { pattern: true, type: true, effect: true, weight: true, note: true },
    orderBy: { createdAt: "asc" },
  });
  // Lapisan pengaman kedua: regex lambat yang terlanjur ada di tabel (mis. tersimpan sebelum validasi ini) dilewati.
  const safe = rows.filter((row) => {
    if (row.type !== "REGEX" || BUILT_IN_PATTERNS.has(row.pattern)) return true;
    const issue = regexPerformanceIssue(row.pattern);
    if (issue) console.warn(`[rules] regex dilewati karena berisiko macet: ${row.pattern}`);
    return issue === null;
  });
  const rules = effectiveRules(safe);
  cache = { at: now, rules };
  return rules;
}

export function invalidateRulesCache(): void {
  cache = null;
}
