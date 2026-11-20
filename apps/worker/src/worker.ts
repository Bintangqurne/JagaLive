import { prisma, type ActionStatus, type Prisma, type WorkerState } from "@jagalive/db";
import {
  commitBatch,
  endSession,
  FINAL_END_REASONS,
  moderateBatch,
  moderationConfigOf,
  quotaOf,
  sessionInclude,
  summarizeHistory,
  type BatchMessage,
  type PipelineMessage,
  type SessionWithContext,
} from "@jagalive/engine";
import { actionPolicySchema, DEFAULT_ACTION_POLICY } from "@jagalive/shared";

import { YouTubeApiError, type LiveChatMessageResource, type LiveChatPage, type LiveChatTarget, type YouTubeClient } from "./youtube/client";
import type { QuotaTracker } from "./youtube/quota";
import { TokenError } from "./youtube/token";

/**
 * Worker live chat YouTube: menemukan siaran yang sedang live, membaca chat-nya secara berkala, menilai pesan dengan
 * mesin yang sama dengan Live Simulasi (@jagalive/engine), mencatat hasilnya ke database, lalu menjalankan tindakannya
 * lewat YouTube Data API. Log ditulis DULU (status PENDING), baru tindakan dikirim, supaya tidak ada tindakan tanpa jejak
 * dan tindakan yang tertunda bisa dicoba lagi setelah worker dinyalakan ulang.
 *
 * Dashboard mengendalikan worker lewat database: sakelar "mulai otomatis" dan status koneksi channel, tombol Mulai
 * pantau / Berhenti (membuat atau menutup LiveSession), aksi manual di Live Monitor (log PENDING), dan Undo (unbanStatus
 * PENDING). Worker melaporkan keadaannya lewat WorkerHeartbeat dan menulis chat terbaru ke LiveChatMessage.
 */

export interface WorkerOptions {
  /** Mode lokal: email akun JagaLive pemilik channel (pengaturan moderasi diambil dari channel akun ini). */
  email?: string;
  /** Mode multi-channel: ID channel JagaLive yang dipantau (diisi supervisor). */
  channelId?: string;
  /** Pantau video tertentu, bukan siaran aktif milik akun yang login (mis. channel lain tempat akun ini moderator). */
  videoId?: string;
  /** Catat saja, tanpa menghapus/timeout/ban di YouTube. */
  dryRun: boolean;
  /** Jeda minimum antar-polling (ms); YouTube juga memberi jeda lewat pollingIntervalMillis. */
  minIntervalMs: number;
  /** Jeda saat menunggu siaran dimulai (ms), dipakai setelah kreator menekan "Cek sekarang" dan untuk --video. */
  waitIntervalMs: number;
  /**
   * Jeda saat menunggu siaran tanpa permintaan dari kreator (ms). Tiap cek memakai 1 unit kuota, jadi cek tiap
   * menit sepanjang hari menghabiskan ±1.440 unit per channel walau tidak ada yang live. Bawaan: sama dengan waitIntervalMs.
   */
  idleIntervalMs?: number;
  /** Berhenti setelah satu siaran selesai. */
  once: boolean;
}

export type SessionEnd = "chat-ended" | "plan-quota" | "api-quota" | "stopped" | "ended-elsewhere";

const WARMUP_MESSAGES = 80;
const MAX_BACKOFF_MS = 60_000;
/** Stream yang terputus (mis. OBS mati) ditunggu selama ini sebelum sesinya ditutup. */
const OFFLINE_END_AFTER_MS = 5 * 60_000;
/** Pesan terbaru yang disimpan per sesi untuk Live Monitor. */
const FEED_LIMIT = 300;
/** Detak ke dashboard paling sering sekali per jangka ini, kecuali keadaannya berubah. */
const HEARTBEAT_MS = 5_000;
/** Selama jeda, perintah dari dashboard (aksi manual, Berhenti, Mulai pantau) diperiksa sesering ini. */
const COMMAND_POLL_MS = 1_000;
/** Setelah kreator menekan "Cek sekarang", siaran dicari tiap waitIntervalMs selama jangka ini. */
export const FAST_CHECK_WINDOW_MS = 15 * 60_000;
/** Galat yang berarti chat ini tidak bisa dipantau lagi. */
const CHAT_GONE = new Set(["liveChatEnded", "liveChatNotFound", "liveChatDisabled", "forbidden", "insufficientPermissions"]);

/** Kenapa siaran tidak dibuka ulang otomatis, menurut alasan sesi terakhirnya berakhir. */
const SKIP_TEXT: Record<string, string> = {
  manual: "pemantauan dihentikan dari dashboard",
  quota: "kuota jam live paket habis",
  "chat-ended": "siaran ini sudah selesai",
  offline: "stream offline terlalu lama",
  suspended: "akun disuspend",
  disconnected: "channel diputuskan",
};
const AUTO_START_OFF = "mulai otomatis dimatikan";

type Logger = (line: string) => void;

interface Beat {
  state: WorkerState;
  detail?: string | null;
  target?: LiveChatTarget | null;
  sessionId?: string | null;
}

/** Akses YouTube dicabut: tidak ada gunanya mencoba lagi, pengguna harus menjalankan `npm run worker:auth`. */
const isRevoked = (error: unknown) => error instanceof TokenError && error.revoked;
const describe = (error: unknown) =>
  error instanceof YouTubeApiError ? error.reason : error instanceof Error ? error.message : String(error);

export class LiveWorker {
  private stopping = false;
  private wake: (() => void) | null = null;
  /** Chat yang sudah selesai di proses ini. YouTube kadang masih menandai siarannya "live" sesaat setelah selesai. */
  private readonly finishedChats = new Set<string>();
  private channelId: string | null = null;
  private lastBeat = { at: 0, key: "" };
  /** Detak terakhir yang dikirim saat worker keluar. */
  private exitBeat: Beat = { state: "OFFLINE", detail: "Worker dimatikan" };

  constructor(
    private readonly client: YouTubeClient,
    private readonly quota: QuotaTracker,
    private readonly options: WorkerOptions,
    private readonly log: Logger = (line) => console.log(`[${new Date().toLocaleTimeString("id-ID")}] ${line}`),
  ) {}

  /** Minta worker berhenti dengan rapi (sesi ditutup, tindakan tertunda tetap tercatat PENDING). */
  stop(): void {
    this.stopping = true;
    this.wake?.();
  }

  private sleep(ms: number): Promise<void> {
    if (this.stopping) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const timer = setTimeout(done, ms);
      function done() {
        clearTimeout(timer);
        resolve();
      }
      this.wake = done;
    }).then(() => {
      this.wake = null;
    });
  }

  /** Jeda sampai `ms` berlalu sambil menjalankan `tick` tiap detik; berhenti lebih awal bila `tick` mengembalikan true. */
  private async idle(ms: number, tick: () => Promise<boolean>): Promise<void> {
    const until = Date.now() + ms;
    while (!this.stopping) {
      const left = until - Date.now();
      if (left <= 0) return;
      await this.sleep(Math.min(COMMAND_POLL_MS, left));
      if (this.stopping) return;
      try {
        if (await tick()) return;
      } catch (error) {
        if (isRevoked(error)) throw error;
        // Gangguan sesaat saat memeriksa perintah dashboard: dicoba lagi pada detik berikutnya.
      }
    }
  }

  /** Laporkan keadaan worker ke dashboard (dibatasi tiap HEARTBEAT_MS kecuali keadaannya berubah). */
  private async beat(beat: Beat, force = false): Promise<void> {
    const channelId = this.channelId;
    if (!channelId) return;
    const key = [beat.state, beat.detail ?? "", beat.target?.liveChatId ?? "", beat.sessionId ?? ""].join("|");
    const now = Date.now();
    if (!force && key === this.lastBeat.key && now - this.lastBeat.at < HEARTBEAT_MS) return;
    this.lastBeat = { at: now, key };
    const data = {
      state: beat.state,
      detail: beat.detail ?? null,
      liveChatId: beat.target?.liveChatId ?? null,
      videoId: beat.target?.videoId ?? null,
      title: beat.target?.title ?? null,
      sessionId: beat.sessionId ?? null,
      quotaUsed: this.quota.usedToday,
      quotaBudget: this.quota.budget,
      lastSeenAt: new Date(now),
    };
    try {
      await prisma.workerHeartbeat.upsert({ where: { channelId }, create: { channelId, ...data }, update: data });
    } catch {
      // Detak yang gagal tidak boleh menghentikan moderasi.
    }
  }

  async run(): Promise<void> {
    const channel = await this.findChannel();
    this.channelId = channel.id;
    this.log(`Channel JagaLive: ${channel.title} (pemilik ${channel.owner})${this.options.dryRun ? " · MODE UJI: tanpa tindakan di YouTube" : ""}`);
    try {
      await this.loop(channel.id);
    } catch (error) {
      this.exitBeat = isRevoked(error)
        ? { state: "ERROR", detail: "Akses YouTube dicabut; jalankan npm run worker:auth" }
        : { state: "ERROR", detail: `Worker berhenti: ${describe(error)}` };
      throw error;
    } finally {
      await this.beat(this.exitBeat, true);
    }
  }

  private async loop(channelId: string): Promise<void> {
    let lastNotice = "";
    const notice = (text: string) => {
      if (text !== lastNotice) this.log(text);
      lastNotice = text;
    };
    let backoff = 2_000;

    while (!this.stopping) {
      try {
        const flags = await prisma.channel.findUnique({
          where: { id: channelId },
          select: { connectionStatus: true, autoStart: true, liveCheckRequestedAt: true, user: { select: { status: true } } },
        });
        if (!flags) throw new Error("Channel tidak ditemukan lagi di database.");
        // Undo dari Log Moderasi (siaran mana pun) tetap dikerjakan walau sedang tidak memantau.
        await this.applyUnbans(channelId);

        const blocked =
          flags.user.status !== "ACTIVE"
            ? "Akun JagaLive disuspend; bot tidak memantau."
            : flags.connectionStatus !== "CONNECTED"
              ? "Channel diputuskan di dashboard; bot berhenti sampai koneksi dites ulang."
              : null;
        if (blocked) {
          notice(blocked);
          await this.beat({ state: "PAUSED", detail: blocked });
          await this.idle(this.options.waitIntervalMs, async () => false);
          continue;
        }

        let target: LiveChatTarget | null;
        const searchedAt = new Date();
        try {
          target = await this.findTarget();
        } catch (error) {
          if (isRevoked(error)) throw error;
          if (error instanceof YouTubeApiError && error.reason === "quotaExceeded") {
            this.log("Kuota harian YouTube API habis. Coba lagi besok (reset tengah malam waktu Pasifik).");
            this.exitBeat = { state: "ERROR", detail: "Kuota harian YouTube API habis" };
            return;
          }
          notice(`Gagal mencari siaran: ${describe(error)}`);
          await this.beat({ state: "WAITING", detail: "Gagal mencari siaran; mencoba lagi" });
          await this.idle(this.options.waitIntervalMs, async () => false);
          continue;
        }
        backoff = 2_000;

        if (!target) {
          const every = this.waitingInterval(flags.liveCheckRequestedAt);
          notice(
            this.options.videoId
              ? `Video ${this.options.videoId} belum live; menunggu…`
              : `Belum ada siaran live di channel ini; dicek lagi tiap ${describeInterval(every)}…`,
          );
          const waiting: Beat = {
            state: "WAITING",
            detail:
              every > this.options.waitIntervalMs
                ? `Belum ada siaran live. Untuk menghemat kuota, dicek tiap ${describeInterval(every)}; tekan Cek sekarang setelah kamu mulai live.`
                : null,
          };
          await this.beat(waiting);
          // Detak tetap dikirim selama jeda panjang (dashboard menganggap worker offline setelah 60 dtk tanpa detak),
          // dan "Cek sekarang" di dashboard membangunkan worker dalam ±1 detik.
          await this.idle(every, async () => {
            await this.beat(waiting);
            return this.liveCheckRequestedSince(channelId, searchedAt);
          });
          continue;
        }

        const skip = await this.skipReason(channelId, target, flags.autoStart);
        if (skip) {
          const hint = skip === AUTO_START_OFF || skip === SKIP_TEXT.manual ? " Tekan Mulai pantau di Live Monitor untuk memantau." : "";
          notice(`"${target.title}" sedang live, tidak dipantau: ${skip}.${hint}`);
          await this.beat({ state: "PAUSED", detail: skip, target });
          // Tombol "Mulai pantau" di dashboard membuat sesi aktif untuk chat ini; tanggapi dalam hitungan detik.
          const chatId = target.liveChatId;
          await this.idle(this.options.waitIntervalMs, () => this.hasActiveSession(channelId, chatId));
          continue;
        }

        lastNotice = "";
        const end = await this.runSession(channelId, target);
        if (end === "chat-ended") this.finishedChats.add(target.liveChatId);
        if (end === "api-quota" || end === "plan-quota" || end === "stopped") return;
        if (this.options.once && end === "chat-ended") {
          this.exitBeat = { state: "OFFLINE", detail: "Worker selesai (--once)" };
          return;
        }
      } catch (error) {
        if (isRevoked(error)) throw error;
        this.log(`Galat sementara (${describe(error)}); mencoba lagi dalam ${Math.round(backoff / 1000)} dtk.`);
        await this.sleep(backoff);
        backoff = Math.min(backoff * 2, MAX_BACKOFF_MS);
      }
    }
  }

  private async findChannel(): Promise<{ id: string; title: string; owner: string }> {
    if (this.options.channelId) {
      const channel = await prisma.channel.findUnique({
        where: { id: this.options.channelId },
        select: { id: true, title: true, user: { select: { email: true } } },
      });
      if (!channel) throw new Error(`Channel ${this.options.channelId} tidak ditemukan.`);
      return { id: channel.id, title: channel.title, owner: channel.user.email };
    }
    const email = this.options.email ?? "";
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: { role: true, channels: { select: { id: true, title: true }, orderBy: { createdAt: "asc" }, take: 1 } },
    });
    if (!user) throw new Error(`Akun JagaLive dengan email ${email} tidak ditemukan.`);
    const channel = user.channels[0];
    if (!channel) throw new Error(`Akun ${email} belum menghubungkan channel (selesaikan onboarding di web dulu).`);
    return { ...channel, owner: email };
  }

  private findTarget(): Promise<LiveChatTarget | null> {
    return this.options.videoId ? this.client.videoLiveChat(this.options.videoId) : this.client.activeBroadcast();
  }

  /** Alasan siaran ini tidak dipantau sekarang, atau null bila boleh dipantau. */
  private async skipReason(channelId: string, target: LiveChatTarget, autoStart: boolean): Promise<string | null> {
    if (this.finishedChats.has(target.liveChatId)) return SKIP_TEXT["chat-ended"]!;
    const latest = await prisma.liveSession.findFirst({
      where: { channelId, isSimulated: false, liveChatId: target.liveChatId },
      orderBy: { startedAt: "desc" },
      select: { status: true, endReason: true },
    });
    if (latest?.status === "ACTIVE") return null; // dilanjutkan, atau dimulai lewat tombol Mulai pantau
    if (latest?.endReason && FINAL_END_REASONS.has(latest.endReason)) return SKIP_TEXT[latest.endReason] ?? "sesinya sudah ditutup";
    if (!autoStart) return AUTO_START_OFF;
    return null;
  }

  /** Jeda cek siaran berikutnya: cepat bila kreator baru saja menekan "Cek sekarang", hemat bila tidak. */
  private waitingInterval(requestedAt: Date | null): number {
    const fast = this.options.waitIntervalMs;
    const idle = Math.max(fast, this.options.idleIntervalMs ?? fast);
    if (this.options.videoId) return fast;
    return requestedAt && Date.now() - requestedAt.getTime() < FAST_CHECK_WINDOW_MS ? fast : idle;
  }

  private async liveCheckRequestedSince(channelId: string, since: Date): Promise<boolean> {
    const channel = await prisma.channel.findUnique({ where: { id: channelId }, select: { liveCheckRequestedAt: true } });
    return !!channel?.liveCheckRequestedAt && channel.liveCheckRequestedAt > since;
  }

  private async hasActiveSession(channelId: string, liveChatId: string): Promise<boolean> {
    return (await prisma.liveSession.count({ where: { channelId, isSimulated: false, liveChatId, status: "ACTIVE" } })) > 0;
  }

  /** Lanjutkan sesi yang belum selesai untuk chat ini (worker dinyalakan ulang atau Mulai pantau), atau mulai sesi baru. */
  private async openSession(channelId: string, target: LiveChatTarget): Promise<string> {
    const active = await prisma.liveSession.findMany({
      where: { channelId, status: "ACTIVE", isSimulated: false },
      select: { id: true, liveChatId: true, startedAt: true, lastTickAt: true },
    });
    let resumed: string | null = null;
    for (const session of active) {
      if (session.liveChatId === target.liveChatId && !resumed) resumed = session.id;
      else await endSession(session.id, session.lastTickAt ?? session.startedAt, "stale");
    }
    if (resumed) {
      this.log(`Melanjutkan sesi ${resumed} untuk "${target.title}".`);
      return resumed;
    }
    // Chat yang sama pernah dipantau (mis. sesinya ditutup karena worker lama tidak aktif): lanjutkan dari posisi terakhirnya
    // supaya pesan lama tidak dinilai dan ditindak dua kali.
    const previous = await prisma.liveSession.findFirst({
      where: { channelId, isSimulated: false, liveChatId: target.liveChatId },
      orderBy: { startedAt: "desc" },
      select: { pageToken: true },
    });
    const now = new Date();
    const created = await prisma.liveSession.create({
      data: {
        channelId,
        youtubeVideoId: target.videoId,
        liveChatId: target.liveChatId,
        title: target.title,
        isSimulated: false,
        startedAt: now,
        lastTickAt: now,
        pageToken: previous?.pageToken ?? null,
      },
      select: { id: true },
    });
    this.log(`Siaran ditemukan: "${target.title}" (https://youtu.be/${target.videoId}). Sesi ${created.id} dimulai.`);
    return created.id;
  }

  private async runSession(channelId: string, target: LiveChatTarget): Promise<SessionEnd> {
    const sessionId = await this.openSession(channelId, target);
    const warmup: PipelineMessage[] = [];
    let backoff = 2_000;
    /** Sejak kapan stream offline (ms), atau null bila online. */
    let offlineSince: number | null = null;
    /** Tindakan tertunda dari proses sebelumnya sudah dicoba kirim. */
    let pendingRetried = false;
    let polls = 0;
    const monitoring: Beat = { state: "MONITORING", target, sessionId };

    while (!this.stopping) {
      try {
        const session = await this.loadSession(sessionId);
        if (!session || session.status === "ENDED") {
          const reason = session?.endReason ?? "manual";
          this.log(
            reason === "manual"
              ? "Pemantauan dihentikan dari dashboard."
              : reason === "stale"
                ? "Sesi ditutup karena dianggap tidak aktif; pemantauan dilanjutkan dengan sesi baru."
                : `Sesi ditutup dari luar worker (${reason}).`,
          );
          return "ended-elsewhere";
        }
        if (session.channel.connectionStatus !== "CONNECTED" || session.channel.user.status !== "ACTIVE") {
          await endSession(sessionId, new Date(), session.channel.user.status !== "ACTIVE" ? "suspended" : "disconnected");
          this.log("Channel diputuskan atau akun disuspend; pemantauan dihentikan.");
          return "ended-elsewhere";
        }
        await this.beat(monitoring);
        if (!pendingRetried) {
          await this.applyPending(session, target.liveChatId, new Map());
          pendingRetried = true;
        }

        const now = new Date();
        const quota = quotaOf(session);
        if (quota.totalSeconds !== null) {
          const cutoff = session.startedAt.getTime() + Math.max(0, quota.totalSeconds - quota.usedBeforeSeconds) * 1000;
          if (now.getTime() >= cutoff) {
            await endSession(sessionId, new Date(cutoff), "quota");
            this.log("Kuota jam live paket JagaLive habis; sesi ditutup. Upgrade paket di halaman Billing.");
            this.exitBeat = { state: "ERROR", detail: "Kuota jam live paket JagaLive habis" };
            return "plan-quota";
          }
        }
        if (!this.quota.canAfford("liveChatMessages.list")) {
          await endSession(sessionId, now, "api-quota");
          this.log(`Anggaran kuota YouTube API worker habis (${this.quota.usedToday}/${this.quota.budget} unit hari ini); sesi ditutup.`);
          this.exitBeat = { state: "ERROR", detail: "Anggaran kuota YouTube API habis" };
          return "api-quota";
        }

        let page: LiveChatPage;
        try {
          page = await this.client.listMessages(target.liveChatId, session.pageToken ?? undefined);
        } catch (error) {
          if (!(error instanceof YouTubeApiError)) throw error;
          if (CHAT_GONE.has(error.reason)) {
            await this.closeSession(sessionId, now);
            this.log(`Chat tidak bisa dibaca lagi (${error.reason}); sesi ditutup.`);
            return "chat-ended";
          }
          if (error.reason === "quotaExceeded") {
            await endSession(sessionId, now, "api-quota");
            this.log("Kuota harian YouTube API habis (quotaExceeded); sesi ditutup.");
            this.exitBeat = { state: "ERROR", detail: "Kuota harian YouTube API habis" };
            return "api-quota";
          }
          if (error.reason === "pageTokenInvalid" || error.reason === "invalidPageToken") {
            await prisma.liveSession.update({ where: { id: sessionId }, data: { pageToken: null } });
            continue;
          }
          throw error; // galat sementara: ditangani di bawah
        }
        backoff = 2_000;

        const chatEnded = page.items.some((item) => item.snippet.type === "chatEndedEvent");
        const messages = toBatchMessages(page.items, session.processedUntil);
        const timeouts = await this.processPage(session, page.items, messages, warmup, page.nextPageToken ?? null, now);

        for (const m of messages) warmup.push({ authorId: m.authorId, authorName: m.authorName, text: m.text, at: m.publishedAt.getTime() });
        warmup.splice(0, Math.max(0, warmup.length - WARMUP_MESSAGES));

        await this.applyPending(session, target.liveChatId, timeouts);
        await this.applyUnbans(channelId);
        if (++polls % 10 === 0) await this.pruneFeed(sessionId);

        if (chatEnded) {
          await endSession(sessionId, new Date(), "chat-ended");
          this.log("Siaran selesai; sesi ditutup.");
          return "chat-ended";
        }

        // Stream terputus (mis. OBS mati atau koneksi putus) belum tentu siaran selesai: tunggu sebelum menutup sesi.
        if (page.offlineAt) {
          if (offlineSince === null) {
            offlineSince = Date.now();
            this.log(`Stream sedang offline; chat tetap dipantau sampai ${OFFLINE_END_AFTER_MS / 60_000} menit.`);
          } else if (Date.now() - offlineSince >= OFFLINE_END_AFTER_MS) {
            await endSession(sessionId, new Date(), "offline");
            this.log("Stream offline terlalu lama; sesi ditutup.");
            return "chat-ended";
          }
        } else if (offlineSince !== null) {
          offlineSince = null;
          this.log("Stream kembali online.");
        }

        // Selama offline chat jarang ramai: baca lebih jarang untuk menghemat kuota. Di sela jeda, perintah dari
        // dashboard (aksi manual, Undo, Berhenti) dijalankan dalam ±1 detik tanpa menunggu pembacaan chat berikutnya.
        const interval = this.options.minIntervalMs * (offlineSince === null ? 1 : 3);
        await this.idle(Math.max(page.pollingIntervalMillis ?? 0, interval), async () => {
          const live = await prisma.liveSession.findUnique({
            where: { id: sessionId },
            select: { status: true, _count: { select: { logs: { where: { OR: [{ actionStatus: "PENDING" }, { unbanStatus: "PENDING" }] } } } } },
          });
          if (!live || live.status !== "ACTIVE") return true;
          if (live._count.logs > 0) {
            await this.applyPending(session, target.liveChatId, new Map());
            await this.applyUnbans(channelId);
          }
          await this.beat(monitoring);
          return false;
        });
      } catch (error) {
        // Apa pun yang bersifat sementara (jaringan, server token, database) dicoba lagi; worker tidak boleh mati di
        // tengah siaran. Hanya akses yang dicabut yang menghentikannya.
        if (isRevoked(error)) throw error;
        this.log(`Galat sementara (${describe(error)}); mencoba lagi dalam ${Math.round(backoff / 1000)} dtk.`);
        await this.sleep(backoff);
        backoff = Math.min(backoff * 2, MAX_BACKOFF_MS);
      }
    }

    // Dihentikan (Ctrl+C): tutup sesi supaya durasinya tercatat ke kuota paket.
    await endSession(sessionId, new Date(), "stopped");
    this.log("Worker dihentikan; sesi ditutup.");
    return "stopped";
  }

  /**
   * Tutup sesi karena chat tidak bisa dibaca. Sesi yang belum sempat membaca satu pesan pun (mis. chat ternyata
   * sudah selesai saat worker baru menyala) dihapus saja supaya tidak muncul sebagai sesi kosong di dashboard.
   */
  private async closeSession(sessionId: string, endedAt: Date): Promise<void> {
    const removed = await prisma.liveSession.deleteMany({ where: { id: sessionId, status: "ACTIVE", processedUntil: 0 } });
    if (removed.count === 0) await endSession(sessionId, endedAt, "chat-ended");
  }

  private loadSession(sessionId: string): Promise<SessionWithContext | null> {
    return prisma.liveSession.findUnique({ where: { id: sessionId }, include: sessionInclude });
  }

  /** Simpan hanya FEED_LIMIT pesan terbaru per sesi untuk Live Monitor. */
  private async pruneFeed(sessionId: string): Promise<void> {
    const boundary = await prisma.liveChatMessage.findFirst({
      where: { sessionId },
      orderBy: { id: "desc" },
      skip: FEED_LIMIT,
      select: { id: true },
    });
    if (boundary) await prisma.liveChatMessage.deleteMany({ where: { sessionId, id: { lte: boundary.id } } });
  }

  /** Nilai pesan satu halaman dan tulis hasilnya. Mengembalikan lama timeout per pesan untuk tindakan berikutnya. */
  private async processPage(
    session: SessionWithContext,
    items: readonly LiveChatMessageResource[],
    messages: BatchMessage[],
    warmup: readonly PipelineMessage[],
    pageToken: string | null,
    now: Date,
  ): Promise<Map<string, number>> {
    const existing = await prisma.moderationLog.findMany({
      where: { sessionId: session.id },
      select: { authorId: true, action: true, undone: true, detectionLayer: true, youtubeMessageId: true, createdAt: true },
    });
    // ID pesan YouTube tidak menyimpan urutan; akun yang sudah di-ban dianggap di-ban sebelum semua pesan baru.
    const history = summarizeHistory(existing, { indexOf: () => undefined, since: messages[0]?.publishedAt.getTime() ?? now.getTime() });
    const authorIds = [...new Set(messages.map((m) => m.authorId))];
    const reputation = new Map(
      authorIds.length === 0
        ? []
        : (await prisma.spammerReputation.findMany({ where: { youtubeUserId: { in: authorIds } } })).map((r) => [r.youtubeUserId, r.violationCount]),
    );

    const output = await moderateBatch({ ...(await moderationConfigOf(session)), history, reputation, warmup, messages });
    const logs = output.logs.map((log) => ({
      ...log,
      actionStatus: (log.action === "FLAG" || this.options.dryRun ? "SKIPPED" : "PENDING") as ActionStatus,
    }));
    await commitBatch({
      sessionId: session.id,
      expectedCursor: session.processedUntil,
      nextCursor: session.processedUntil + messages.length,
      now,
      output: { ...output, logs },
      sessionData: { pageToken },
      feed: toFeedRows(items),
    });

    if (messages.length > 0) {
      const counts = logs.reduce<Record<string, number>>((acc, l) => ({ ...acc, [l.action]: (acc[l.action] ?? 0) + 1 }), {});
      const detail = Object.entries(counts).map(([action, n]) => `${ACTION_LABEL[action] ?? action} ${n}`).join(", ");
      this.log(`${messages.length} pesan diperiksa · ${logs.length} terdeteksi${detail ? ` (${detail})` : ""} · kuota API ${this.quota.usedToday}/${this.quota.budget}`);
      for (const l of logs) this.log(`  ✗ ${ACTION_LABEL[l.action]} · ${l.authorName}: ${truncate(l.message, 70)}  [${l.detectionLayer}: ${l.matchedRule ?? "-"}]`);
    }
    return output.timeoutSeconds;
  }

  /** Kirim tindakan berstatus PENDING (otomatis maupun manual dari dashboard) ke YouTube dan catat hasilnya per log. */
  private async applyPending(session: SessionWithContext, liveChatId: string, timeouts: ReadonlyMap<string, number>): Promise<void> {
    const pending = await prisma.moderationLog.findMany({
      where: { sessionId: session.id, actionStatus: "PENDING" },
      orderBy: { createdAt: "asc" },
      take: 200,
      select: { id: true, youtubeMessageId: true, authorId: true, authorName: true, action: true, undone: true, detectionLayer: true },
    });
    if (pending.length === 0) return;

    const policy = actionPolicySchema.safeParse(session.channel.settings?.actionPolicy).data ?? DEFAULT_ACTION_POLICY;
    const defaultTimeout = policy.steps.find((s) => s.action === "TIMEOUT")?.timeoutSeconds ?? 300;
    // Akun yang akan di-ban permanen tidak perlu timeout lebih dulu (hemat 200 unit kuota).
    const banning = new Set(pending.filter((l) => l.action === "BAN" && !l.undone).map((l) => l.authorId));

    for (const log of pending) {
      if (log.undone || this.options.dryRun) {
        const reason = log.undone ? "Dibatalkan kreator sebelum dikirim ke YouTube." : "Worker berjalan dalam mode uji (--dry-run).";
        await prisma.moderationLog.update({ where: { id: log.id }, data: { actionStatus: "SKIPPED", actionError: reason } });
        continue;
      }
      let status: ActionStatus = "APPLIED";
      let error: string | null = null;
      let banId: string | null = null;
      try {
        if (log.action !== "FLAG") {
          if (!this.quota.canAfford("liveChatMessages.delete")) throw new QuotaShortage("pesan tidak dihapus");
          await this.deleteMessage(log.youtubeMessageId);
        }
        if (log.action === "BAN" || (log.action === "TIMEOUT" && !banning.has(log.authorId))) {
          if (!this.quota.canAfford("liveChatBans.insert")) throw new QuotaShortage("pesan dihapus, tetapi akun tidak di-timeout/ban");
          banId = await this.client.ban(liveChatId, log.authorId, log.action === "TIMEOUT" ? (timeouts.get(log.youtubeMessageId) ?? defaultTimeout) : undefined);
          if (log.action === "BAN") banning.delete(log.authorId);
        }
        if (log.detectionLayer === "MANUAL") this.log(`  ✋ ${ACTION_LABEL[log.action]} manual dari dashboard · ${log.authorName}`);
      } catch (caught) {
        status = "FAILED";
        error = describeActionError(caught);
        this.log(`  ! Gagal ${ACTION_LABEL[log.action]?.toLowerCase()} ${log.authorName}: ${error}`);
      }
      const data: Prisma.ModerationLogUpdateInput = { actionStatus: status, actionError: error, ...(banId ? { externalBanId: banId } : {}) };
      const updated = await prisma.moderationLog.update({ where: { id: log.id }, data, select: { undone: true } });
      // Kreator menekan Undo selagi ban sedang dikirim: cabut lagi.
      if (updated.undone && banId) await prisma.moderationLog.update({ where: { id: log.id }, data: { unbanStatus: "PENDING" } });
    }
  }

  /** Cabut timeout/ban di YouTube untuk tindakan yang dibatalkan kreator (Undo atau Tandai bukan spam). */
  private async applyUnbans(channelId: string): Promise<void> {
    const pending = await prisma.moderationLog.findMany({
      where: { unbanStatus: "PENDING", session: { channelId } },
      take: 50,
      select: { id: true, authorName: true, externalBanId: true },
    });
    for (const log of pending) {
      let status: ActionStatus = "APPLIED";
      let error: string | null = null;
      try {
        if (this.options.dryRun) {
          status = "SKIPPED";
          error = "Worker berjalan dalam mode uji (--dry-run).";
        } else if (!log.externalBanId) {
          throw new Error("ID ban tidak tersimpan; cabut lewat YouTube Studio.");
        } else {
          if (!this.quota.canAfford("liveChatBans.delete")) throw new QuotaShortage("ban tidak dicabut");
          await this.unban(log.externalBanId);
          this.log(`  ↺ Timeout/ban dicabut · ${log.authorName}`);
        }
      } catch (caught) {
        status = "FAILED";
        error = describeActionError(caught);
        this.log(`  ! Gagal mencabut ban ${log.authorName}: ${error}`);
      }
      await prisma.moderationLog.update({ where: { id: log.id }, data: { unbanStatus: status, unbanError: error } });
    }
  }

  private async deleteMessage(messageId: string): Promise<void> {
    try {
      await this.client.deleteMessage(messageId);
    } catch (error) {
      // Sudah dihapus (oleh moderator lain atau penulisnya sendiri): tujuan tercapai.
      if (error instanceof YouTubeApiError && error.reason === "liveChatMessageNotFound") return;
      throw error;
    }
  }

  private async unban(banId: string): Promise<void> {
    try {
      await this.client.unban(banId);
    } catch (error) {
      // Timeout sudah habis atau ban sudah dicabut lewat YouTube Studio: tujuan tercapai.
      if (error instanceof YouTubeApiError && error.reason === "liveChatBanNotFound") return;
      throw error;
    }
  }
}

class QuotaShortage extends Error {}

const describeActionError = (caught: unknown) =>
  caught instanceof QuotaShortage
    ? `Anggaran kuota YouTube API tidak cukup: ${caught.message}.`
    : caught instanceof YouTubeApiError
      ? `${caught.reason}: ${caught.message}`
      : (caught as Error).message;

const ACTION_LABEL: Record<string, string> = { FLAG: "Tandai", DELETE: "Hapus", TIMEOUT: "Timeout", BAN: "Ban" };

const truncate = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

const authorOf = (item: LiveChatMessageResource) => {
  const author = item.authorDetails;
  const authorId = author?.channelId ?? item.snippet.authorChannelId;
  const text = item.snippet.textMessageDetails?.messageText ?? item.snippet.displayMessage;
  return { author, authorId, text };
};

/**
 * Ubah item chat YouTube menjadi pesan untuk mesin moderasi. Hanya pesan teks yang dinilai; pesan pemilik channel dan
 * moderator dilewati (YouTube juga tidak mengizinkan menghapusnya).
 */
export function toBatchMessages(items: readonly LiveChatMessageResource[], startIndex: number): BatchMessage[] {
  const messages: BatchMessage[] = [];
  for (const item of items) {
    if (item.snippet.type !== "textMessageEvent") continue;
    const { author, authorId, text } = authorOf(item);
    if (author?.isChatOwner || author?.isChatModerator) continue;
    if (!authorId || !text) continue;
    messages.push({
      id: item.id,
      index: startIndex + messages.length,
      authorId,
      authorName: author?.displayName ?? authorId,
      text,
      publishedAt: new Date(item.snippet.publishedAt),
    });
  }
  return messages;
}

/** Baris feed Live Monitor: semua pesan teks, termasuk milik pemilik channel dan moderator (diberi peran). */
export function toFeedRows(items: readonly LiveChatMessageResource[]): Omit<Prisma.LiveChatMessageCreateManyInput, "sessionId">[] {
  const rows: Omit<Prisma.LiveChatMessageCreateManyInput, "sessionId">[] = [];
  for (const item of items) {
    if (item.snippet.type !== "textMessageEvent") continue;
    const { author, authorId, text } = authorOf(item);
    if (!authorId || !text) continue;
    rows.push({
      youtubeMessageId: item.id,
      authorId,
      authorName: author?.displayName ?? authorId,
      text,
      authorRole: author?.isChatOwner ? "owner" : author?.isChatModerator ? "moderator" : null,
      publishedAt: new Date(item.snippet.publishedAt),
    });
  }
  return rows;
}

function describeInterval(ms: number): string {
  return ms % 60_000 === 0 ? `${ms / 60_000} menit` : `${Math.round(ms / 1000)} detik`;
}
