import { analyze } from "@jagalive/detection";
import { z } from "zod";

import { rateLimit } from "@/lib/rate-limit";

const bodySchema = z.object({ message: z.string().trim().min(1).max(500) });

const LIMIT = { max: 30, windowMs: 60_000 };

function clientKey(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anonim";
}

/**
 * Demo interaktif di landing page: menjalankan engine deteksi (sensitivitas NORMAL, aturan bawaan)
 * pada satu pesan. Tidak menyimpan apa pun.
 */
export async function POST(request: Request) {
  const limit = rateLimit(clientKey(request), LIMIT);
  if (!limit.allowed) {
    return Response.json(
      { error: "Terlalu banyak percobaan. Coba lagi sebentar lagi." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Pesan wajib diisi (maks. 500 karakter)." }, { status: 400 });
  }

  const { isSpam, score, layer, matchedRule, normalized, threshold, signals } = analyze(parsed.data.message, {
    sensitivity: "NORMAL",
  });
  return Response.json({
    isSpam,
    score,
    layer,
    matchedRule,
    normalized,
    threshold,
    signals: signals.slice(0, 5).map(({ layer, rule, strength }) => ({ layer, rule, strength })),
  });
}
