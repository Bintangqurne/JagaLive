import "server-only";

import { prisma } from "@jagalive/db";
import { DEFAULT_GLOBAL_RULES, type Rule } from "@jagalive/detection";

/**
 * Aturan deteksi global dari tabel GlobalRule (yang aktif), dengan cache singkat supaya tiap batch
 * pesan tidak membaca database. Admin yang mengubah aturan memanggil `invalidateRulesCache()`;
 * instance server lain mengikuti setelah TTL habis. Bila tabel kosong, dipakai aturan bawaan paket.
 */

const TTL_MS = 30_000;
let cache: { at: number; rules: readonly Rule[] } | null = null;

export async function getActiveRules(now = Date.now()): Promise<readonly Rule[]> {
  if (cache && now - cache.at < TTL_MS) return cache.rules;
  const rows = await prisma.globalRule.findMany({
    where: { isActive: true },
    select: { pattern: true, type: true, effect: true, weight: true, note: true },
    orderBy: { createdAt: "asc" },
  });
  const rules: readonly Rule[] =
    rows.length > 0
      ? rows.map((r) => ({ pattern: r.pattern, type: r.type, effect: r.effect, weight: r.weight, note: r.note ?? undefined }))
      : DEFAULT_GLOBAL_RULES;
  cache = { at: now, rules };
  return rules;
}

export function invalidateRulesCache(): void {
  cache = null;
}
