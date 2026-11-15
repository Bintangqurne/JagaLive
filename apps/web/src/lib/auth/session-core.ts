import { jwtVerify, SignJWT } from "jose";

/**
 * Inti sesi stateless (JWT HS256 yang ditandatangani). Tanpa dependensi Next sehingga bisa
 * dipakai proxy, server action, dan unit test. Payload hanya memuat data minimum (id + peran);
 * status akun selalu diperiksa ulang ke database oleh DAL.
 */

export const SESSION_COOKIE = "jagalive_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export type SessionRole = "CREATOR" | "ADMIN";

export interface SessionPayload {
  userId: string;
  role: SessionRole;
}

const DEV_FALLBACK_SECRET = "dev-only-insecure-secret-change-me-0123456789";
let warnedAboutFallback = false;

function getKey(secret = process.env.SESSION_SECRET): Uint8Array {
  if (secret && secret.length >= 32) return new TextEncoder().encode(secret);
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET wajib diisi (minimal 32 karakter) di production.");
  }
  if (!warnedAboutFallback) {
    warnedAboutFallback = true;
    console.warn("[auth] SESSION_SECRET kosong/pendek: memakai kunci development yang tidak aman.");
  }
  return new TextEncoder().encode(DEV_FALLBACK_SECRET);
}

export async function encryptSession(payload: SessionPayload, secret?: string): Promise<string> {
  return new SignJWT({ role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getKey(secret));
}

/** Mengembalikan payload bila token sah dan belum kedaluwarsa; selain itu null (tidak pernah melempar). */
export async function decryptSession(token: string | undefined, secret?: string): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getKey(secret), { algorithms: ["HS256"] });
    const role = payload.role;
    if (typeof payload.sub !== "string" || (role !== "CREATOR" && role !== "ADMIN")) return null;
    return { userId: payload.sub, role };
  } catch {
    return null;
  }
}

// ───────────────────────────── State OAuth Google ─────────────────────────────

/** Cookie sementara selama pengguna berada di halaman izin Google (state + PKCE). */
export const OAUTH_COOKIE = "jagalive_oauth";
export const OAUTH_MAX_AGE_SECONDS = 10 * 60;

export interface OAuthState {
  /** Nilai acak yang harus kembali utuh dari Google (anti-CSRF). */
  state: string;
  /** PKCE code_verifier. */
  verifier: string;
  /** "login" = masuk dengan Google; "youtube" = menghubungkan channel YouTube. */
  purpose: "login" | "youtube";
  /** Halaman tujuan setelah selesai (hanya dari daftar putih, lihat OAUTH_RETURN_PATHS). */
  next?: string;
}

/** Halaman yang boleh menjadi tujuan setelah menghubungkan YouTube (mencegah open redirect). */
export const OAUTH_RETURN_PATHS = ["/onboarding", "/dashboard/settings/channel"] as const;

export async function signOAuthState(payload: OAuthState, secret?: string): Promise<string> {
  return new SignJWT({ typ: "oauth", state: payload.state, verifier: payload.verifier, purpose: payload.purpose, next: payload.next })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${OAUTH_MAX_AGE_SECONDS}s`)
    .sign(getKey(secret));
}

/** Payload state OAuth bila token sah, belum kedaluwarsa, dan memang token state (bukan token sesi). */
export async function verifyOAuthState(token: string | undefined, secret?: string): Promise<OAuthState | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getKey(secret), { algorithms: ["HS256"] });
    const { typ, state, verifier, purpose, next } = payload;
    if (typ !== "oauth" || typeof state !== "string" || typeof verifier !== "string") return null;
    if (purpose !== "login" && purpose !== "youtube") return null;
    const safeNext = (OAUTH_RETURN_PATHS as readonly unknown[]).includes(next) ? (next as string) : undefined;
    return { state, verifier, purpose, ...(safeNext ? { next: safeNext } : {}) };
  } catch {
    return null;
  }
}

export function oauthCookieOptions() {
  return { ...sessionCookieOptions(), maxAge: OAUTH_MAX_AGE_SECONDS };
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}
