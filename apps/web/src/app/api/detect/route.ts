import { analyze } from "@jagalive/detection";
import { z } from "zod";

import { clientIp } from "@/lib/client-ip";
import { rateLimit } from "@/lib/rate-limit";

const bodySchema = z.object({ message: z.string().trim().min(1).max(500) });

const LIMIT = { max: 30, windowMs: 60_000 };
/** Batas semua pengunjung digabung, supaya memalsukan alamat IP tidak membuka batas. */
const GLOBAL_LIMIT = { max: 600, windowMs: 60_000 };

/**
 * Demo interaktif di landing page: menjalankan engine deteksi (sensitivitas NORMAL, aturan bawaan)
 * pada satu pesan. Tidak menyimpan apa pun.
 */
export async function POST(request: Request) {
  const own = rateLimit(`detect:${clientIp(request.headers)}`, LIMIT);
  const limit = own.allowed ? rateLimit("detect:semua", GLOBAL_LIMIT) : own;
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
