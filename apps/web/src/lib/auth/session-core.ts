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

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}
