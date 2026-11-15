import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Folder apps/worker (tempat .secrets/ berada), apa pun direktori kerjanya. */
export const WORKER_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const SECRETS_DIR = path.join(WORKER_DIR, ".secrets");

/** Muat .env di root repo (sama seperti web dan Prisma). Variabel yang sudah ada di lingkungan tidak ditimpa. */
export function loadEnv(): void {
  const file = path.resolve(WORKER_DIR, "../../.env");
  if (existsSync(file)) process.loadEnvFile(file);
}

export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
  apiBase: string;
  authUrl: string;
  tokenUrl: string;
}

/**
 * Kredensial OAuth (klien jenis "Desktop app" dari Google Cloud Console). URL bisa diarahkan ke server YouTube palsu
 * (`npm run fake-youtube -w apps/worker`) untuk pengujian tanpa akun Google.
 */
export function googleConfig(): GoogleConfig {
  const clientId = process.env.YOUTUBE_CLIENT_ID ?? "";
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET ?? "";
  if (!clientId || !clientSecret) {
    throw new Error("YOUTUBE_CLIENT_ID dan YOUTUBE_CLIENT_SECRET belum diatur di .env. Lihat apps/worker/README.md.");
  }
  return {
    clientId,
    clientSecret,
    apiBase: (process.env.YOUTUBE_API_BASE ?? "https://www.googleapis.com/youtube/v3").replace(/\/$/, ""),
    authUrl: process.env.YOUTUBE_AUTH_URL ?? "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: process.env.YOUTUBE_TOKEN_URL ?? "https://oauth2.googleapis.com/token",
  };
}

/**
 * Klien OAuth "Web application" milik web JagaLive (GOOGLE_CLIENT_ID/SECRET). Izin yang diberikan kreator lewat tombol
 * "Hubungkan YouTube" diterbitkan untuk klien ini, jadi worker mode multi-channel harus memakai klien yang sama untuk
 * memperbarui token.
 */
export function webGoogleConfig(): GoogleConfig {
  const clientId = process.env.GOOGLE_CLIENT_ID ?? "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET ?? "";
  if (!clientId || !clientSecret) {
    throw new Error("GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET (klien Web application yang sama dengan web) belum diatur di .env.");
  }
  return {
    clientId,
    clientSecret,
    apiBase: (process.env.YOUTUBE_API_BASE ?? "https://www.googleapis.com/youtube/v3").replace(/\/$/, ""),
    authUrl: process.env.GOOGLE_AUTH_URL ?? "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: process.env.GOOGLE_TOKEN_URL ?? process.env.YOUTUBE_TOKEN_URL ?? "https://oauth2.googleapis.com/token",
  };
}
