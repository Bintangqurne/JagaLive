import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { authorizationUrl, createPkce, googleConfig } from "@/lib/auth/google";
import { OAUTH_COOKIE, oauthCookieOptions, signOAuthState } from "@/lib/auth/session-core";

export const dynamic = "force-dynamic";

/** Mulai "Masuk dengan Google": simpan state + PKCE di cookie sementara, lalu arahkan ke halaman Google. */
export async function GET() {
  const config = googleConfig();
  if (!config) redirect("/login?error=google-config");

  const { state, verifier, challenge } = createPkce();
  (await cookies()).set(OAUTH_COOKIE, await signOAuthState({ state, verifier, purpose: "login" }), oauthCookieOptions());
  redirect(authorizationUrl(config, { state, challenge, purpose: "login" }));
}
