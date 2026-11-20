import { prisma } from "@jagalive/db";
import { decryptSecret, encryptSecret } from "@jagalive/engine";

import type { GoogleConfig } from "./env";
import { LiveWorker, type WorkerOptions } from "./worker";
import { YouTubeClient } from "./youtube/client";
import type { QuotaTracker } from "./youtube/quota";
import { TokenError, TokenProvider } from "./youtube/token";

/**
 * Mode multi-channel: satu LiveWorker per channel yang kreatornya sudah memberi izin lewat "Hubungkan YouTube" di
 * dashboard. Daftar channel dipindai ulang berkala, jadi kreator baru langsung terlindungi tanpa menyentuh worker,
 * dan channel yang diputuskan langsung berhenti dipantau. Masalah di satu channel (mis. izin dicabut) tidak
 * mengganggu channel lain.
 */

export interface SupervisorOptions extends Pick<WorkerOptions, "dryRun" | "minIntervalMs" | "waitIntervalMs" | "idleIntervalMs"> {
  /** Jeda memindai ulang daftar channel terhubung (ms). */
  scanIntervalMs: number;
}

interface Running {
  worker: LiveWorker;
  done: Promise<void>;
  title: string;
}

/** Worker yang berhenti sendiri (mis. kuota API habis) tidak langsung dinyalakan ulang. */
const RESTART_COOLDOWN_MS = 15 * 60_000;

type Logger = (line: string) => void;
const timestamped: Logger = (line) => console.log(`[${new Date().toLocaleTimeString("id-ID")}] ${line}`);

export class ChannelSupervisor {
  private stopping = false;
  private wake: (() => void) | null = null;
  private readonly running = new Map<string, Running>();
  /** channelId → versi izin (updatedAt) yang ditolak Google; dicoba lagi hanya setelah kreator menghubungkan ulang. */
  private readonly revoked = new Map<string, number>();
  /** channelId → kapan boleh dinyalakan ulang setelah worker-nya berhenti sendiri. */
  private readonly cooldownUntil = new Map<string, number>();
  private announcedEmpty = false;

  constructor(
    private readonly config: GoogleConfig,
    private readonly quota: QuotaTracker,
    private readonly options: SupervisorOptions,
    private readonly log: Logger = timestamped,
  ) {}

  stop(): void {
    this.stopping = true;
    for (const { worker } of this.running.values()) worker.stop();
    this.wake?.();
  }

  get activeChannels(): number {
    return this.running.size;
  }

  async run(): Promise<void> {
    this.log(`Mode multi-channel: memantau semua channel yang terhubung lewat dashboard${this.options.dryRun ? " · MODE UJI" : ""}.`);
    try {
      while (!this.stopping) {
        try {
          await this.scan();
        } catch (error) {
          this.log(`Gagal membaca daftar channel: ${(error as Error).message}; dicoba lagi.`);
        }
        await new Promise<void>((resolve) => {
          const timer = setTimeout(done, this.options.scanIntervalMs);
          function done() {
            clearTimeout(timer);
            resolve();
          }
          this.wake = done;
        });
      }
    } finally {
      for (const { worker } of this.running.values()) worker.stop();
      await Promise.all([...this.running.values()].map((r) => r.done));
    }
  }

  private async scan(): Promise<void> {
    const channels = await prisma.channel.findMany({
      where: { user: { status: "ACTIVE", youtubeConnection: { isNot: null } } },
      select: { id: true, title: true, userId: true, user: { select: { youtubeConnection: { select: { refreshTokenEnc: true, updatedAt: true } } } } },
    });
    const wanted = new Set(channels.map((c) => c.id));

    for (const [id, run] of this.running) {
      if (!wanted.has(id)) {
        this.log(`[${run.title}] izin YouTube diputus dari dashboard; pemantauan dihentikan.`);
        run.worker.stop();
      }
    }

    if (channels.length === 0) {
      if (!this.announcedEmpty) this.log("Belum ada channel yang terhubung lewat dashboard (Hubungkan YouTube); menunggu…");
      this.announcedEmpty = true;
      return;
    }
    this.announcedEmpty = false;

    const now = Date.now();
    for (const channel of channels) {
      const connection = channel.user.youtubeConnection!;
      const version = connection.updatedAt.getTime();
      if (this.running.has(channel.id)) continue;
      if (this.revoked.get(channel.id) === version) continue;
      if ((this.cooldownUntil.get(channel.id) ?? 0) > now) continue;
      this.start(channel.id, channel.title, channel.userId, connection.refreshTokenEnc, version);
    }
  }

  private start(channelId: string, title: string, userId: string, refreshTokenEnc: string, version: number): void {
    const log: Logger = (line) => this.log(`[${title}] ${line}`);
    let refreshToken: string;
    try {
      refreshToken = decryptSecret(refreshTokenEnc);
    } catch (error) {
      log(`Izin YouTube tidak bisa dibaca (${(error as Error).message}). Periksa TOKEN_ENCRYPTION_KEY sama dengan milik web.`);
      this.revoked.set(channelId, version);
      return;
    }

    // Bila Google memberi refresh token baru, simpan lagi (terenkripsi) supaya izin tetap berlaku.
    const tokens = new TokenProvider(this.config, { refreshToken }, async (token) => {
      await prisma.youtubeConnection.update({ where: { userId }, data: { refreshTokenEnc: encryptSecret(token.refreshToken) } });
    });
    const client = new YouTubeClient(this.config.apiBase, tokens, this.quota);
    const worker = new LiveWorker(client, this.quota, { ...this.options, channelId, once: false }, log);

    const done = worker
      .run()
      .then(() => {
        // Berhenti sendiri (bukan karena supervisor): beri jeda sebelum dicoba lagi.
        if (!this.stopping && this.running.get(channelId)?.worker === worker) this.cooldownUntil.set(channelId, Date.now() + RESTART_COOLDOWN_MS);
      })
      .catch(async (error: unknown) => {
        if (error instanceof TokenError && error.revoked) {
          log("Izin YouTube dicabut atau kedaluwarsa; menunggu kreator menghubungkan ulang dari dashboard.");
          this.revoked.set(channelId, version);
          await prisma.channel.update({ where: { id: channelId }, data: { connectionStatus: "ERROR" } }).catch(() => {});
        } else {
          log(`Worker berhenti karena galat: ${(error as Error).message}; dicoba lagi nanti.`);
          this.cooldownUntil.set(channelId, Date.now() + 60_000);
        }
      })
      .finally(() => {
        if (this.running.get(channelId)?.worker === worker) this.running.delete(channelId);
      });
    this.running.set(channelId, { worker, done, title });
    log("Pemantauan dimulai.");
  }
}
