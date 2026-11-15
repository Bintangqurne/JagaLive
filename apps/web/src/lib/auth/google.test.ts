import { createHash } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";

import { adminEmails } from "./accounts";
import { authorizationUrl, createPkce, exchangeCode, fetchGoogleProfile, GoogleAuthError, googleConfig, type GoogleWebConfig } from "./google";
import { decryptSession, encryptSession, signOAuthState, verifyOAuthState } from "./session-core";

const SECRET = "x".repeat(40);
const CONFIG: GoogleWebConfig = {
  clientId: "id.apps.googleusercontent.com",
  clientSecret: "secret",
  authUrl: "https://auth.test/o",
  tokenUrl: "https://token.test",
  userInfoUrl: "https://userinfo.test",
  redirectUri: "http://localhost:3000/api/auth/google/callback",
};
const json = (status: number, body: unknown) => async () => new Response(JSON.stringify(body), { status });

describe("state OAuth", () => {
  it("bolak-balik utuh dan tidak bisa dipakai sebagai sesi (begitu pula sebaliknya)", async () => {
    const token = await signOAuthState({ state: "s", verifier: "v", purpose: "login" }, SECRET);
    expect(await verifyOAuthState(token, SECRET)).toEqual({ state: "s", verifier: "v", purpose: "login" });
    expect(await decryptSession(token, SECRET)).toBeNull();
    const session = await encryptSession({ userId: "u1", role: "CREATOR" }, SECRET);
    expect(await verifyOAuthState(session, SECRET)).toBeNull();
  });

  it("menolak token yang ditandatangani kunci lain", async () => {
    const token = await signOAuthState({ state: "s", verifier: "v", purpose: "youtube" }, SECRET);
    expect(await verifyOAuthState(token, "y".repeat(40))).toBeNull();
  });
});

describe("PKCE dan URL otorisasi", () => {
  it("challenge = SHA-256 dari verifier (base64url)", () => {
    const { verifier, challenge, state } = createPkce();
    expect(challenge).toBe(createHash("sha256").update(verifier).digest("base64url"));
    expect(state.length).toBeGreaterThan(10);
  });

  it("login hanya meminta identitas; channel meminta izin YouTube secara offline", () => {
    const login = new URL(authorizationUrl(CONFIG, { state: "s", challenge: "c", purpose: "login" }));
    expect(login.searchParams.get("scope")).toBe("openid email profile");
    expect(login.searchParams.get("code_challenge_method")).toBe("S256");
    expect(login.searchParams.get("redirect_uri")).toBe(CONFIG.redirectUri);
    expect(login.searchParams.get("access_type")).toBeNull();

    const youtube = new URL(authorizationUrl(CONFIG, { state: "s", challenge: "c", purpose: "youtube" }));
    expect(youtube.searchParams.get("scope")).toContain("youtube.force-ssl");
    expect(youtube.searchParams.get("access_type")).toBe("offline");
  });
});

describe("pertukaran kode dan profil", () => {
  it("mengirim verifier dan secret, lalu membaca profil", async () => {
    let tokenBody = "";
    const fetchImpl = (async (url: string | URL, init?: RequestInit) => {
      if (String(url) === CONFIG.tokenUrl) {
        tokenBody = String(init?.body);
        return new Response(JSON.stringify({ access_token: "at", scope: "openid email" }), { status: 200 });
      }
      return new Response(JSON.stringify({ sub: "123", email: "Kreator@Gmail.com", email_verified: true, name: "Kreator", picture: "p.png" }), { status: 200 });
    }) as typeof fetch;
    const tokens = await exchangeCode(CONFIG, "kode", "verifier", fetchImpl);
    expect(tokenBody).toContain("code_verifier=verifier");
    expect(tokenBody).toContain("client_secret=secret");
    const profile = await fetchGoogleProfile(CONFIG, tokens.accessToken, fetchImpl);
    expect(profile).toEqual({ sub: "123", email: "kreator@gmail.com", emailVerified: true, name: "Kreator", picture: "p.png" });
  });

  it("melempar GoogleAuthError bila Google menolak kode", async () => {
    await expect(exchangeCode(CONFIG, "salah", "v", json(400, { error: "invalid_grant" }) as unknown as typeof fetch)).rejects.toBeInstanceOf(GoogleAuthError);
  });
});

describe("konfigurasi", () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  it("null bila klien belum diisi; redirect URI mengikuti NEXT_PUBLIC_APP_URL", () => {
    delete process.env.GOOGLE_CLIENT_ID;
    expect(googleConfig()).toBeNull();
    process.env.GOOGLE_CLIENT_ID = "id";
    process.env.GOOGLE_CLIENT_SECRET = "s";
    process.env.NEXT_PUBLIC_APP_URL = "https://jagalive.qurne.com/";
    expect(googleConfig()?.redirectUri).toBe("https://jagalive.qurne.com/api/auth/google/callback");
  });

  it("ADMIN_EMAILS dinormalkan", () => {
    expect([...adminEmails(" A@x.com, b@y.com ,,")]).toEqual(["a@x.com", "b@y.com"]);
  });
});
