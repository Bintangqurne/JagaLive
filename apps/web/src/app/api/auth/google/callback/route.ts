import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { upsertGoogleUser } from "@/lib/auth/accounts";
import { homePathFor } from "@/lib/auth/dal";
import { exchangeCode, fetchGoogleProfile, GoogleAuthError, googleConfig } from "@/lib/auth/google";
import { encryptSession, OAUTH_COOKIE, SESSION_COOKIE, sessionCookieOptions, verifyOAuthState } from "@/lib/auth/session-core";

export const dynamic = "force-dynamic";

/**
 * Google mengarahkan kembali ke sini. State dicocokkan dengan cookie sementara (anti-CSRF), kode ditukar di server
 * dengan PKCE, lalu akun dicari/dibuat dan sesi JagaLive dibuat. redirect() dipanggil di luar try/catch.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const store = await cookies();
  const saved = await verifyOAuthState(store.get(OAUTH_COOKIE)?.value);
  store.delete(OAUTH_COOKIE);

  const config = googleConfig();
  const code = params.get("code");
  if (params.get("error")) redirect("/login?error=google-denied");
  if (!config) redirect("/login?error=google-config");
  if (!saved || !code || params.get("state") !== saved.state) redirect("/login?error=google-state");

  let destination: string;
  try {
    const tokens = await exchangeCode(config, code, saved.verifier);
    const profile = await fetchGoogleProfile(config, tokens.accessToken);
    const user = await upsertGoogleUser(profile);
    if (user.status !== "ACTIVE") {
      destination = "/login?error=suspended";
    } else {
      store.set(SESSION_COOKIE, await encryptSession({ userId: user.id, role: user.role }), sessionCookieOptions());
      destination = homePathFor(user);
    }
  } catch (error) {
    console.error("[auth] masuk dengan Google gagal:", error);
    destination = `/login?error=${error instanceof GoogleAuthError ? error.code : "google-failed"}`;
  }
  redirect(destination);
}
