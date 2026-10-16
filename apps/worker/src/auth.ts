/**
 * Hubungkan worker ke akun YouTube (sekali saja):  npm run worker:auth
 *
 * Alur OAuth "loopback" untuk aplikasi desktop: server kecil di 127.0.0.1 menerima kode dari Google, lalu kode ditukar
 * dengan refresh token (PKCE). Token disimpan di apps/worker/.secrets/token.json (tidak masuk Git).
 */
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import path from "node:path";

import { googleConfig, loadEnv, SECRETS_DIR } from "./env";
import { QuotaTracker } from "./youtube/quota";
import { YouTubeClient } from "./youtube/client";
import { exchangeCode, TokenProvider, writeToken, YOUTUBE_SCOPE } from "./youtube/token";

loadEnv();
const TOKEN_FILE = process.env.WORKER_TOKEN_FILE ?? path.join(SECRETS_DIR, "token.json");
const TIMEOUT_MS = 5 * 60_000;

const config = googleConfig();
const base64url = (buffer: Buffer) => buffer.toString("base64url");
const codeVerifier = base64url(randomBytes(48));
const codeChallenge = base64url(createHash("sha256").update(codeVerifier).digest());
const state = base64url(randomBytes(16));

const page = (title: string, text: string) =>
  `<!doctype html><meta charset="utf-8"><title>${title}</title><body style="font-family:system-ui;padding:40px"><h2>${title}</h2><p>${text}</p></body>`;

const code = await new Promise<{ code: string; redirectUri: string }>((resolve, reject) => {
  let redirectUri = "";
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", redirectUri);
    if (url.pathname !== "/") {
      res.writeHead(404).end();
      return;
    }
    const error = url.searchParams.get("error");
    const received = url.searchParams.get("code");
    if (error || !received || url.searchParams.get("state") !== state) {
      res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" }).end(page("Gagal menghubungkan", `Alasan: ${error ?? "state tidak cocok"}. Tutup tab ini dan ulangi.`));
      server.close();
      reject(new Error(`Otorisasi dibatalkan: ${error ?? "state tidak cocok"}`));
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(page("JagaLive terhubung", "Silakan kembali ke terminal. Tab ini boleh ditutup."));
    server.close();
    resolve({ code: received, redirectUri });
  });
  server.listen(0, "127.0.0.1", () => {
    const address = server.address();
    if (!address || typeof address === "string") return reject(new Error("Gagal membuka port lokal."));
    redirectUri = `http://127.0.0.1:${address.port}`;
    const authUrl = new URL(config.authUrl);
    authUrl.search = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: YOUTUBE_SCOPE,
      access_type: "offline",
      prompt: "consent",
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
      state,
    }).toString();
    console.log("\nBuka tautan ini di browser dan login dengan akun pemilik channel (atau moderatornya):\n");
    console.log(authUrl.toString(), "\n");
    if (!process.env.NO_BROWSER) openBrowser(authUrl.toString());
  });
  setTimeout(() => {
    server.close();
    reject(new Error("Waktu habis (5 menit) menunggu persetujuan di browser."));
  }, TIMEOUT_MS).unref();
});

const token = await exchangeCode(config, { code: code.code, codeVerifier, redirectUri: code.redirectUri });
await writeToken(TOKEN_FILE, token);
console.log(`Token tersimpan di ${TOKEN_FILE}`);

const client = new YouTubeClient(config.apiBase, new TokenProvider(config, token, TOKEN_FILE), new QuotaTracker(10_000, path.join(path.dirname(TOKEN_FILE), "quota.json")));
const channel = await client.myChannel().catch((error: Error) => {
  console.warn("Token tersimpan, tetapi gagal membaca channel:", error.message);
  return null;
});
if (channel) console.log(`Login sebagai channel: ${channel.title} (${channel.id})`);
else console.log("Akun ini belum punya channel YouTube. Buat channel dulu atau pakai akun lain.");
console.log("\nLangkah berikutnya: npm run worker -- --email <email akun JagaLive>");

function openBrowser(url: string): void {
  const [command, args] =
    process.platform === "win32" ? ["cmd", ["/c", "start", "", url.replace(/&/g, "^&")]] : [process.platform === "darwin" ? "open" : "xdg-open", [url]];
  try {
    spawn(command as string, args as string[], { stdio: "ignore", detached: true }).unref();
  } catch {
    // buka manual dari tautan di atas
  }
}
