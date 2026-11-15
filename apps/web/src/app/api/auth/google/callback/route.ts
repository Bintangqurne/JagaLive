import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { upsertGoogleUser } from "@/lib/auth/accounts";
import { getAuthState, homePathFor } from "@/lib/auth/dal";
import { exchangeCode, fetchGoogleProfile, GoogleAuthError, googleConfig, type GoogleWebConfig } from "@/lib/auth/google";
import { encryptSession, OAUTH_COOKIE, SESSION_COOKIE, sessionCookieOptions, verifyOAuthState, type OAuthState } from "@/lib/auth/session-core";
import { saveYoutubeConnection, YOUTUBE_SCOPE } from "@/lib/youtube/connection";

export const dynamic = "force-dynamic";

/**
 * Google mengarahkan kembali ke sini, baik untuk "Masuk dengan Google" maupun "Hubungkan YouTube". State dicocokkan
 * dengan cookie sementara (anti-CSRF), kode ditukar di server dengan PKCE. redirect() dipanggil di luar try/catch.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const store = await cookies();
  const saved = await verifyOAuthState(store.get(OAUTH_COOKIE)?.value);
  store.delete(OAUTH_COOKIE);

  // Galat dikembalikan ke halaman asal: /login untuk masuk, halaman onboarding/pengaturan untuk YouTube.
  const back = saved?.purpose === "youtube" ? (saved.next ?? "/onboarding") : "/login";
  const config = googleConfig();
  const code = params.get("code");
  if (params.get("error")) redirect(`${back}?error=google-denied`);
  if (!config) redirect(`${back}?error=google-config`);
  if (!saved || !code || params.get("state") !== saved.state) redirect(`${back}?error=google-state`);

  const destination = saved.purpose === "youtube" ? await connectYoutube(config, saved, code) : await signIn(config, saved, code);
  redirect(destination);
}

async function signIn(config: GoogleWebConfig, saved: OAuthState, code: string): Promise<string> {
  try {
    const tokens = await exchangeCode(config, code, saved.verifier);
    const profile = await fetchGoogleProfile(config, tokens.accessToken);
    const user = await upsertGoogleUser(profile);
    if (user.status !== "ACTIVE") return "/login?error=suspended";
    (await cookies()).set(SESSION_COOKIE, await encryptSession({ userId: user.id, role: user.role }), sessionCookieOptions());
    return homePathFor(user);
  } catch (error) {
    console.error("[auth] masuk dengan Google gagal:", error);
    return `/login?error=${error instanceof GoogleAuthError ? error.code : "google-failed"}`;
  }
}

/** Simpan izin YouTube (refresh token terenkripsi) untuk kreator yang sedang masuk. */
async function connectYoutube(config: GoogleWebConfig, saved: OAuthState, code: string): Promise<string> {
  const next = saved.next ?? "/onboarding";
  const { user } = await getAuthState();
  if (!user || user.role !== "CREATOR") return "/login";
  try {
    const tokens = await exchangeCode(config, code, saved.verifier);
    // Di layar izin Google, kreator bisa tidak mencentang izin YouTube; tanpa izin itu moderasi tidak mungkin.
    if (!tokens.scope.split(" ").includes(YOUTUBE_SCOPE)) return `${next}?error=youtube-scope`;
    if (!tokens.refreshToken) return `${next}?error=youtube-offline`;
    const profile = await fetchGoogleProfile(config, tokens.accessToken);
    await saveYoutubeConnection(user.id, { googleSub: profile.sub, email: profile.email, refreshToken: tokens.refreshToken, scope: tokens.scope });
    return `${next}?youtube=connected`;
  } catch (error) {
    console.error("[youtube] menghubungkan YouTube gagal:", error);
    return `${next}?error=youtube-failed`;
  }
}
