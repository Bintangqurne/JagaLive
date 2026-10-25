/**
 * Worker JagaLive untuk live chat YouTube sungguhan.
 *
 *   npm run worker -- --email raka@example.com            pantau siaran aktif milik akun YouTube yang login
 *   npm run worker -- --email raka@example.com --dry-run  catat saja, tanpa menghapus/timeout/ban
 *   npm run worker -- --email ... --video <id video>       pantau video tertentu (akun login harus moderator)
 *
 * Lihat apps/worker/README.md untuk menyiapkan Google Cloud dan langkah uji.
 */
import path from "node:path";
import { parseArgs } from "node:util";

import { prisma } from "@jagalive/db";

import { googleConfig, loadEnv, SECRETS_DIR } from "./env";
import { LiveWorker } from "./worker";
import { YouTubeClient } from "./youtube/client";
import { QuotaTracker } from "./youtube/quota";
import { readToken, TokenError, TokenProvider } from "./youtube/token";

loadEnv();

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    video: { type: "string" },
    "dry-run": { type: "boolean", default: false },
    once: { type: "boolean", default: false },
    "min-interval": { type: "string", default: "5000" },
    "wait-interval": { type: "string", default: "30000" },
    "quota-budget": { type: "string" },
    "token-file": { type: "string" },
  },
});

const email = values.email ?? process.env.WORKER_USER_EMAIL;
if (!email) {
  console.error("Wajib: --email <email akun JagaLive pemilik channel> (atau WORKER_USER_EMAIL di .env).");
  process.exit(1);
}

const tokenFile = values["token-file"] ?? process.env.WORKER_TOKEN_FILE ?? path.join(SECRETS_DIR, "token.json");
const token = await readToken(tokenFile);
if (!token) {
  console.error(`Belum ada token YouTube di ${tokenFile}. Jalankan dulu: npm run worker:auth`);
  process.exit(1);
}

const config = googleConfig();
const budget = Number(values["quota-budget"] ?? process.env.YOUTUBE_QUOTA_BUDGET ?? 10_000);
const quota = new QuotaTracker(budget, path.join(path.dirname(tokenFile), "quota.json"));
await quota.load();
const client = new YouTubeClient(config.apiBase, new TokenProvider(config, token, tokenFile), quota);

const worker = new LiveWorker(client, quota, {
  email,
  videoId: values.video,
  dryRun: values["dry-run"],
  once: values.once,
  minIntervalMs: Math.max(1000, Number(values["min-interval"])),
  waitIntervalMs: Math.max(1000, Number(values["wait-interval"])),
});

let signals = 0;
const onSignal = () => {
  signals++;
  if (signals > 1) process.exit(130);
  console.log("\nMenghentikan worker… (tekan Ctrl+C sekali lagi untuk paksa keluar)");
  worker.stop();
};
process.on("SIGINT", onSignal);
process.on("SIGTERM", onSignal);

try {
  const channel = await client.myChannel().catch((error: unknown) => {
    if (error instanceof TokenError && error.revoked) throw error;
    // Galat sementara di awal tidak menghentikan worker; loop di bawah mencoba lagi sendiri.
    console.warn(`Belum bisa membaca info channel (${error instanceof Error ? error.message : String(error)}); worker tetap berjalan.`);
    return undefined;
  });
  if (channel !== undefined) console.log(channel ? `Akun YouTube: ${channel.title} (${channel.id})` : "Akun YouTube ini belum punya channel.");
  console.log(`Kuota API terpakai hari ini (perkiraan worker): ${quota.usedToday}/${budget} unit`);
  await worker.run();
} catch (error) {
  if (error instanceof TokenError && error.revoked) {
    console.error("Akses YouTube dicabut atau kedaluwarsa. Jalankan ulang: npm run worker:auth");
  } else {
    console.error("Worker berhenti karena galat:", error instanceof Error ? error.message : error);
  }
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
