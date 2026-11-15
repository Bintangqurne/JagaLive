import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { requireCreator } from "@/lib/auth/dal";
import { authorizationUrl, createPkce, googleConfig } from "@/lib/auth/google";
import { OAUTH_COOKIE, OAUTH_RETURN_PATHS, oauthCookieOptions, signOAuthState } from "@/lib/auth/session-core";

export const dynamic = "force-dynamic";

/**
 * "Hubungkan YouTube": minta izin moderasi (youtube.force-ssl) secara offline sehingga worker bisa bertindak di live
 * chat atas nama channel. Kembali ke /api/auth/google/callback, lalu ke halaman asal (?next=).
 */
export async function GET(request: NextRequest) {
  await requireCreator();
  const requested = request.nextUrl.searchParams.get("next");
  const next = (OAUTH_RETURN_PATHS as readonly string[]).includes(requested ?? "") ? requested! : "/onboarding";

  const config = googleConfig();
  if (!config) redirect(`${next}?error=google-config`);

  const { state, verifier, challenge } = createPkce();
  (await cookies()).set(OAUTH_COOKIE, await signOAuthState({ state, verifier, purpose: "youtube", next }), oauthCookieOptions());
  redirect(authorizationUrl(config, { state, challenge, purpose: "youtube" }));
}
