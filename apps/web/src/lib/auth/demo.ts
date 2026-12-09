import { DEMO_ACCOUNTS } from "@jagalive/shared";

/**
 * Aturan akun demo. Saat DEMO_MODE=true siapa pun bisa masuk sebagai akun demo, termasuk admin, jadi admin demo
 * dibatasi: akun asli (masuk lewat Google) disamarkan dan tidak bisa ditindak. Setel DEMO_ADMIN=false untuk menutup
 * login admin demo sama sekali, misalnya saat situs dibuka ke internet lewat tunnel.
 */

type Env = Record<string, string | undefined>;

export const demoModeEnabled = (env: Env = process.env): boolean => env.DEMO_MODE === "true";

export const demoAdminEnabled = (env: Env = process.env): boolean => demoModeEnabled(env) && env.DEMO_ADMIN !== "false";

/** Sesi ini memakai akun admin demo (bukan admin sungguhan dari ADMIN_EMAILS). */
export const isDemoAdmin = (userId: string): boolean => userId === DEMO_ACCOUNTS.admin.id;

/** Akun asli = pernah masuk dengan Google; akun hasil seed tidak punya googleId. */
export const isRealAccount = (user: { googleId: string | null }): boolean => user.googleId !== null;

export const HIDDEN_NAME = "Akun asli (disamarkan)";
export const HIDDEN_EMAIL = "disembunyikan";

/** Nama dan email yang boleh dilihat admin ini. */
export function visibleIdentity<T extends { name: string; email: string; googleId: string | null }>(
  user: T,
  viewerId: string,
): { name: string; email: string } {
  return isDemoAdmin(viewerId) && isRealAccount(user) ? { name: HIDDEN_NAME, email: HIDDEN_EMAIL } : { name: user.name, email: user.email };
}

/** Samarkan email/nama akun asli di dalam teks atau metadata bebas (log audit). */
export function maskIdentities<T>(value: T, secrets: readonly string[]): T {
  if (typeof value === "string") {
    let text: string = value;
    for (const secret of secrets) if (secret) text = text.split(secret).join(HIDDEN_EMAIL);
    return text as T;
  }
  if (Array.isArray(value)) return value.map((item) => maskIdentities(item, secrets)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, maskIdentities(item, secrets)])) as T;
  }
  return value;
}
