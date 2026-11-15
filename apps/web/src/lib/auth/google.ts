import "server-only";

import { createHash, randomBytes } from "node:crypto";

/**
 * Login dengan Google (OAuth 2.0 authorization code + PKCE) tanpa SDK. Klien OAuth yang dipakai berjenis
 * "Web application" dengan redirect URI `${NEXT_PUBLIC_APP_URL}/api/auth/google/callback`. Alamat endpoint Google bisa
 * diganti lewat env (GOOGLE_AUTH_URL, GOOGLE_TOKEN_URL, GOOGLE_USERINFO_URL) untuk pengujian dengan server tiruan.
 */

export interface GoogleWebConfig {
  clientId: string;
  clientSecret: string;
  authUrl: string;
  tokenUrl: string;
  userInfoUrl: string;
  redirectUri: string;
}

export type OAuthPurpose = "login" | "youtube";

/** Login hanya butuh identitas; menghubungkan channel butuh izin moderasi YouTube (Tahap 2). */
const SCOPES: Record<OAuthPurpose, string[]> = {
  login: ["openid", "email", "profile"],
  youtube: ["openid", "email", "https://www.googleapis.com/auth/youtube.force-ssl"],
};

/** Konfigurasi klien Google, atau null bila GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET belum diisi. */
export function googleConfig(): GoogleWebConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return {
    clientId,
    clientSecret,
    authUrl: process.env.GOOGLE_AUTH_URL ?? "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: process.env.GOOGLE_TOKEN_URL ?? "https://oauth2.googleapis.com/token",
    userInfoUrl: process.env.GOOGLE_USERINFO_URL ?? "https://openidconnect.googleapis.com/v1/userinfo",
    // Harus sama persis dengan "Authorized redirect URI" di Google Cloud Console.
    redirectUri: process.env.GOOGLE_REDIRECT_URI ?? `${appUrl}/api/auth/google/callback`,
  };
}

const base64url = (buffer: Buffer) => buffer.toString("base64url");

/** state anti-CSRF + pasangan PKCE untuk satu kali login. */
export function createPkce(): { state: string; verifier: string; challenge: string } {
  const verifier = base64url(randomBytes(48));
  return {
    state: base64url(randomBytes(16)),
    verifier,
    challenge: base64url(createHash("sha256").update(verifier).digest()),
  };
}

export function authorizationUrl(config: GoogleWebConfig, options: { state: string; challenge: string; purpose: OAuthPurpose }): string {
  const url = new URL(config.authUrl);
  const youtube = options.purpose === "youtube";
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: SCOPES[options.purpose].join(" "),
    state: options.state,
    code_challenge: options.challenge,
    code_challenge_method: "S256",
    // Login: biarkan pengguna memilih akun. Channel: minta refresh token (offline) dan tampilkan izin lagi.
    ...(youtube ? { access_type: "offline", prompt: "consent", include_granted_scopes: "true" } : { prompt: "select_account" }),
  }).toString();
  return url.toString();
}

export interface GoogleTokens {
  accessToken: string;
  refreshToken: string | null;
  scope: string;
}

/** Galat alur Google; `code` dipakai sebagai ?error= di halaman masuk. */
export class GoogleAuthError extends Error {
  constructor(
    message: string,
    readonly code = "google-failed",
  ) {
    super(message);
  }
}

/** Tukar kode otorisasi dengan token (di sisi server, memakai client secret + PKCE verifier). */
export async function exchangeCode(config: GoogleWebConfig, code: string, verifier: string, fetchImpl: typeof fetch = fetch): Promise<GoogleTokens> {
  const response = await fetchImpl(config.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      grant_type: "authorization_code",
      code,
      code_verifier: verifier,
      redirect_uri: config.redirectUri,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await response.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; scope?: string; error?: string; error_description?: string };
  if (!response.ok || !body.access_token) throw new GoogleAuthError(body.error_description ?? body.error ?? `HTTP ${response.status}`);
  return { accessToken: body.access_token, refreshToken: body.refresh_token ?? null, scope: body.scope ?? "" };
}

export interface GoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture: string | null;
}

/** Profil akun Google dari endpoint userinfo OpenID Connect. */
export async function fetchGoogleProfile(config: GoogleWebConfig, accessToken: string, fetchImpl: typeof fetch = fetch): Promise<GoogleProfile> {
  const response = await fetchImpl(config.userInfoUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new GoogleAuthError(`Gagal membaca profil Google (HTTP ${response.status}).`);
  const body = (await response.json()) as { sub?: string; email?: string; email_verified?: boolean | string; name?: string; picture?: string };
  if (!body.sub || !body.email) throw new GoogleAuthError("Profil Google tidak memuat ID atau email.");
  return {
    sub: body.sub,
    email: body.email.toLowerCase(),
    emailVerified: body.email_verified === true || body.email_verified === "true",
    name: body.name?.trim() || body.email.split("@")[0]!,
    picture: body.picture ?? null,
  };
}
