interface Window {
  count: number;
  resetAt: number;
}

const windows = new Map<string, Window>();

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

/**
 * Pembatas laju sederhana di memori (jendela tetap) per kunci.
 * Hanya upaya terbaik: di serverless tiap instance punya hitungan sendiri, cukup untuk
 * mencegah penyalahgunaan endpoint demo publik, bukan untuk jaminan ketat.
 */
export function rateLimit(key: string, { max, windowMs }: { max: number; windowMs: number }, now = Date.now()): RateLimitResult {
  // Bersihkan entri kedaluwarsa agar Map tidak tumbuh tanpa batas.
  if (windows.size > 1000) {
    for (const [k, w] of windows) if (w.resetAt <= now) windows.delete(k);
  }

  const current = windows.get(key);
  if (!current || current.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  current.count += 1;
  return current.count > max
    ? { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)) }
    : { allowed: true, retryAfterSeconds: 0 };
}
