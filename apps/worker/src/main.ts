/**
 * Worker JagaLive untuk live chat YouTube sungguhan.
 *
 *   npm run worker                                         mode multi-channel: semua channel yang dihubungkan
 *                                                          kreator lewat dashboard (Hubungkan YouTube)
 *   npm run worker -- --dry-run                            catat saja, tanpa menghapus/timeout/ban
 *   npm run worker -- --email raka@example.com            mode lokal: satu channel dengan token npm run worker:auth
 *   npm run worker -- --email ... --video <id video>       mode lokal, pantau video tertentu (akun login harus moderator)
 *
 * Lihat apps/worker/README.md untuk menyiapkan Google Cloud dan langkah uji.
 */
import path from "node:path";
import { parseArgs } from "node:util";

import { prisma } from "@jagalive/db";

import { googleConfig, loadEnv, SECRETS_DIR, webGoogleConfig } from "./env";
import { ChannelSupervisor } from "./supervisor";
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
    // 10 dtk ≈ 1.800 unit/jam: kuota harian 10.000 cukup untuk ±3 jam live plus tindakan.
    "min-interval": { type: "string", default: "10000" },
    "wait-interval": { type: "string", default: "60000" },
    // Menunggu siaran tanpa "Cek sekarang": 5 mnt ≈ 288 unit/hari per channel (bukan 1.440 bila tiap menit).
    "idle-interval": { type: "string", default: "300000" },
    "scan-interval": { type: "string", default: "30000" },
    "quota-budget": { type: "string" },
    "token-file": { type: "string" },
  },
});

const budget = Number(values["quota-budget"] ?? process.env.YOUTUBE_QUOTA_BUDGET ?? 10_000);
const intervals = {
  minIntervalMs: Math.max(1000, Number(values["min-interval"])),
  waitIntervalMs: Math.max(1000, Number(values["wait-interval"])),
  idleIntervalMs: Math.max(1000, Number(values["idle-interval"])),
};

/** Ctrl+C pertama menghentikan dengan rapi (sesi ditutup); yang kedua memaksa keluar. */
function onShutdown(stop: () => void) {
  let signals = 0;
  const handler = () => {
    signals++;
    if (signals > 1) process.exit(130);
    console.log("\nMenghentikan worker… (tekan Ctrl+C sekali lagi untuk paksa keluar)");
    stop();
  };
  process.on("SIGINT", handler);
  process.on("SIGTERM", handler);
}

async function runMultiChannel() {
  const config = webGoogleConfig();
  if (!process.env.TOKEN_ENCRYPTION_KEY) throw new Error("TOKEN_ENCRYPTION_KEY belum diatur di .env (harus sama dengan milik web).");
  // Satu proyek Google Cloud berbagi satu kuota harian untuk semua channel.
  const quota = new QuotaTracker(budget, path.join(SECRETS_DIR, "quota.json"));
  await quota.load();
  console.log(`Kuota API terpakai hari ini (perkiraan worker): ${quota.usedToday}/${budget} unit`);
  const supervisor = new ChannelSupervisor(config, quota, {
    ...intervals,
    dryRun: values["dry-run"],
    scanIntervalMs: Math.max(1000, Number(values["scan-interval"])),
  });
  onShutdown(() => supervisor.stop());
  await supervisor.run();
}

async function runLocal(email: string) {
  const tokenFile = values["token-file"] ?? process.env.WORKER_TOKEN_FILE ?? path.join(SECRETS_DIR, "token.json");
  const token = await readToken(tokenFile);
  if (!token) throw new Error(`Belum ada token YouTube di ${tokenFile}. Jalankan dulu: npm run worker:auth`);

  const config = googleConfig();
  const quota = new QuotaTracker(budget, path.join(path.dirname(tokenFile), "quota.json"));
  await quota.load();
  const client = new YouTubeClient(config.apiBase, new TokenProvider(config, token, tokenFile), quota);
  const worker = new LiveWorker(client, quota, { ...intervals, email, videoId: values.video, dryRun: values["dry-run"], once: values.once });
  onShutdown(() => worker.stop());

  const channel = await client.myChannel().catch((error: unknown) => {
    if (error instanceof TokenError && error.revoked) throw error;
    // Galat sementara di awal tidak menghentikan worker; loop di bawah mencoba lagi sendiri.
    console.warn(`Belum bisa membaca info channel (${error instanceof Error ? error.message : String(error)}); worker tetap berjalan.`);
    return undefined;
  });
  if (channel !== undefined) console.log(channel ? `Akun YouTube: ${channel.title} (${channel.id})` : "Akun YouTube ini belum punya channel.");
  console.log(`Kuota API terpakai hari ini (perkiraan worker): ${quota.usedToday}/${budget} unit`);
  await worker.run();
}

try {
  if (values.email) await runLocal(values.email);
  else await runMultiChannel();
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
