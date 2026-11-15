import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type { GoogleConfig } from "../env";

export const YOUTUBE_SCOPE = "https://www.googleapis.com/auth/youtube.force-ssl";

export interface StoredToken {
  refreshToken: string;
  accessToken?: string;
  /** ms epoch */
  expiresAt?: number;
  scope?: string;
}

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
  error?: string;
  error_description?: string;
}

export async function readToken(file: string): Promise<StoredToken | null> {
  try {
    const data = JSON.parse(await readFile(file, "utf8")) as StoredToken;
    return data.refreshToken ? data : null;
  } catch {
    return null;
  }
}

export async function writeToken(file: string, token: StoredToken): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  // Mode 600: hanya pemilik berkas (diabaikan di Windows; foldernya sudah di .gitignore).
  await writeFile(file, JSON.stringify(token, null, 2), { encoding: "utf8", mode: 0o600 });
}

/** Tukar kode otorisasi (alur loopback + PKCE) dengan token. */
export async function exchangeCode(
  config: GoogleConfig,
  params: { code: string; codeVerifier: string; redirectUri: string },
  fetchImpl: typeof fetch = fetch,
): Promise<StoredToken> {
  const body = await postToken(
    config,
    {
      grant_type: "authorization_code",
      code: params.code,
      code_verifier: params.codeVerifier,
      redirect_uri: params.redirectUri,
    },
    fetchImpl,
  );
  if (!body.refresh_token) {
    throw new Error("Google tidak mengirim refresh token. Cabut akses aplikasi di myaccount.google.com/permissions lalu ulangi.");
  }
  return {
    refreshToken: body.refresh_token,
    accessToken: body.access_token,
    expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000,
    scope: body.scope,
  };
}

async function postToken(config: GoogleConfig, fields: Record<string, string>, fetchImpl: typeof fetch): Promise<TokenResponse> {
  let response: Response;
  try {
    response = await fetchImpl(config.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, ...fields }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    // Jaringan putus sesaat bukan berarti akses dicabut: worker akan mencoba lagi.
    throw new TokenError(`Gagal menghubungi server token Google: ${(error as Error).message}`, false);
  }
  const body = (await response.json().catch(() => ({}))) as TokenResponse;
  if (!response.ok || !body.access_token) {
    const reason = body.error_description ?? body.error ?? `HTTP ${response.status}`;
    throw new TokenError(reason, body.error === "invalid_grant");
  }
  return body;
}

export class TokenError extends Error {
  constructor(
    message: string,
    /** Refresh token dicabut atau kedaluwarsa: jalankan ulang `npm run worker:auth`. */
    readonly revoked: boolean,
  ) {
    super(message);
  }
}

/**
 * Penyedia access token: memakai token yang tersimpan selama masih berlaku lebih dari 60 detik, menyegarkannya
 * bila tidak, dan menyimpan hasilnya kembali ke berkas.
 */
export class TokenProvider {
  private refreshing: Promise<string> | null = null;

  constructor(
    private readonly config: GoogleConfig,
    private token: StoredToken,
    /** Berkas token (mode lokal), fungsi penyimpan (mis. ke database bila Google memberi refresh token baru), atau null. */
    private readonly store: string | ((token: StoredToken) => Promise<void>) | null,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async accessToken(): Promise<string> {
    if (this.token.accessToken && (this.token.expiresAt ?? 0) - Date.now() > 60_000) return this.token.accessToken;
    return this.refresh();
  }

  /** Paksa penyegaran (mis. setelah API menjawab 401). Panggilan bersamaan berbagi satu permintaan. */
  refresh(): Promise<string> {
    this.refreshing ??= (async () => {
      try {
        const body = await postToken(this.config, { grant_type: "refresh_token", refresh_token: this.token.refreshToken }, this.fetchImpl);
        this.token = {
          ...this.token,
          accessToken: body.access_token,
          expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000,
          refreshToken: body.refresh_token ?? this.token.refreshToken,
        };
        if (typeof this.store === "string") await writeToken(this.store, this.token);
        else if (this.store && body.refresh_token) await this.store(this.token);
        return body.access_token!;
      } finally {
        this.refreshing = null;
      }
    })();
    return this.refreshing;
  }
}
