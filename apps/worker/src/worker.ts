import { prisma, type ActionStatus } from "@jagalive/db";
import {
  commitBatch,
  endSession,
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
 */

export interface WorkerOptions {
  /** Email akun JagaLive pemilik channel (pengaturan moderasi diambil dari channel akun ini). */
  email: string;
  /** Pantau video tertentu, bukan siaran aktif milik akun yang login (mis. channel lain tempat akun ini moderator). */
  videoId?: string;
  /** Catat saja, tanpa menghapus/timeout/ban di YouTube. */
  dryRun: boolean;
  /** Jeda minimum antar-polling (ms); YouTube juga memberi jeda lewat pollingIntervalMillis. */
  minIntervalMs: number;
  /** Jeda saat menunggu siaran dimulai (ms). */
  waitIntervalMs: number;
  /** Berhenti setelah satu siaran selesai. */
  once: boolean;
}

export type SessionEnd = "chat-ended" | "plan-quota" | "api-quota" | "stopped" | "ended-elsewhere";

const WARMUP_MESSAGES = 80;
const MAX_BACKOFF_MS = 60_000;
/** Stream yang terputus (mis. OBS mati) ditunggu selama ini sebelum sesinya ditutup. */
const OFFLINE_END_AFTER_MS = 5 * 60_000;
/** Galat yang berarti chat ini tidak bisa dipantau lagi. */
const CHAT_GONE = new Set(["liveChatEnded", "liveChatNotFound", "liveChatDisabled", "forbidden", "insufficientPermissions"]);

type Logger = (line: string) => void;

/** Akses YouTube dicabut: tidak ada gunanya mencoba lagi, pengguna harus menjalankan `npm run worker:auth`. */
const isRevoked = (error: unknown) => error instanceof TokenError && error.revoked;
const describe = (error: unknown) =>
  error instanceof YouTubeApiError ? error.reason : error instanceof Error ? error.message : String(error);

export class LiveWorker {
  private stopping = false;
  private wake: (() => void) | null = null;
  /** Chat yang sudah selesai di proses ini. YouTube kadang masih menandai siarannya "live" sesaat setelah selesai. */
  private readonly finishedChats = new Set<string>();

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

  async run(): Promise<void> {
    const channel = await this.findChannel();
    this.log(`Channel JagaLive: ${channel.title} (pemilik ${this.options.email})${this.options.dryRun ? " · MODE UJI: tanpa tindakan di YouTube" : ""}`);

    let waitingLogged = false;
    while (!this.stopping) {
      let target: LiveChatTarget | null;
      try {
        target = await this.findTarget();
      } catch (error) {
        if (isRevoked(error)) throw error;
        if (error instanceof YouTubeApiError && error.reason === "quotaExceeded") {
          this.log("Kuota harian YouTube API habis. Coba lagi besok (reset tengah malam waktu Pasifik).");
          return;
        }
        this.log(`Gagal mencari siaran: ${describe(error)}`);
        await this.sleep(this.options.waitIntervalMs);
        continue;
      }
      const finished = target !== null && this.finishedChats.has(target.liveChatId);
      if (!target || finished) {
        if (!waitingLogged) {
          this.log(
            finished
              ? "Siaran terakhir sudah selesai; menunggu siaran baru…"
              : this.options.videoId
                ? `Video ${this.options.videoId} belum live; menunggu…`
                : "Belum ada siaran live di channel ini; menunggu…",
          );
        }
        waitingLogged = true;
        await this.sleep(this.options.waitIntervalMs);
        continue;
      }
      waitingLogged = false;
      const end = await this.runSession(channel.id, target);
      if (end === "chat-ended") this.finishedChats.add(target.liveChatId);
      if (end === "api-quota" || end === "plan-quota" || end === "stopped" || this.options.once) return;
    }
  }

  private async findChannel() {
    const user = await prisma.user.findUnique({
      where: { email: this.options.email.toLowerCase() },
      select: { role: true, channels: { select: { id: true, title: true }, orderBy: { createdAt: "asc" }, take: 1 } },
    });
    if (!user) throw new Error(`Akun JagaLive dengan email ${this.options.email} tidak ditemukan.`);
    const channel = user.channels[0];
    if (!channel) throw new Error(`Akun ${this.options.email} belum menghubungkan channel (selesaikan onboarding di web dulu).`);
    return channel;
  }

  private findTarget(): Promise<LiveChatTarget | null> {
    return this.options.videoId ? this.client.videoLiveChat(this.options.videoId) : this.client.activeBroadcast();
  }

  /** Lanjutkan sesi yang belum selesai untuk chat ini (worker dinyalakan ulang), atau mulai sesi baru. */
  private async openSession(channelId: string, target: LiveChatTarget): Promise<string> {
    const active = await prisma.liveSession.findMany({
      where: { channelId, status: "ACTIVE", isSimulated: false },
      select: { id: true, liveChatId: true, startedAt: true, lastTickAt: true },
    });
    let resumed: string | null = null;
    for (const session of active) {
      if (session.liveChatId === target.liveChatId && !resumed) resumed = session.id;
      else await endSession(session.id, session.lastTickAt ?? session.startedAt);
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

    while (!this.stopping) {
      try {
        const session = await this.loadSession(sessionId);
        if (!session || session.status === "ENDED") {
          this.log("Sesi ditutup dari luar worker.");
          return "ended-elsewhere";
        }
        if (!pendingRetried) {
          await this.applyPending(session, target.liveChatId, new Map());
          pendingRetried = true;
        }

        const now = new Date();
        const quota = quotaOf(session);
        if (quota.totalSeconds !== null) {
          const cutoff = session.startedAt.getTime() + Math.max(0, quota.totalSeconds - quota.usedBeforeSeconds) * 1000;
          if (now.getTime() >= cutoff) {
            await endSession(sessionId, new Date(cutoff));
            this.log("Kuota jam live paket JagaLive habis; sesi ditutup. Upgrade paket di halaman Billing.");
            return "plan-quota";
          }
        }
        if (!this.quota.canAfford("liveChatMessages.list")) {
          await endSession(sessionId, now);
          this.log(`Anggaran kuota YouTube API worker habis (${this.quota.usedToday}/${this.quota.budget} unit hari ini); sesi ditutup.`);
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
            await endSession(sessionId, now);
            this.log("Kuota harian YouTube API habis (quotaExceeded); sesi ditutup.");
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
        const timeouts = await this.processPage(session, messages, warmup, page.nextPageToken ?? null, now);

        for (const m of messages) warmup.push({ authorId: m.authorId, authorName: m.authorName, text: m.text, at: m.publishedAt.getTime() });
        warmup.splice(0, Math.max(0, warmup.length - WARMUP_MESSAGES));

        await this.applyPending(session, target.liveChatId, timeouts);

        if (chatEnded) {
          await endSession(sessionId, new Date());
          this.log("Siaran selesai; sesi ditutup.");
          return "chat-ended";
        }

        // Stream terputus (mis. OBS mati atau koneksi putus) belum tentu siaran selesai: tunggu sebelum menutup sesi.
        if (page.offlineAt) {
          if (offlineSince === null) {
            offlineSince = Date.now();
            this.log(`Stream sedang offline; chat tetap dipantau sampai ${OFFLINE_END_AFTER_MS / 60_000} menit.`);
          } else if (Date.now() - offlineSince >= OFFLINE_END_AFTER_MS) {
            await endSession(sessionId, new Date());
            this.log("Stream offline terlalu lama; sesi ditutup.");
            return "chat-ended";
          }
        } else if (offlineSince !== null) {
          offlineSince = null;
          this.log("Stream kembali online.");
        }
        // Selama offline chat jarang ramai: baca lebih jarang untuk menghemat kuota.
        const interval = this.options.minIntervalMs * (offlineSince === null ? 1 : 3);
        await this.sleep(Math.max(page.pollingIntervalMillis ?? 0, interval));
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
    await endSession(sessionId, new Date());
    this.log("Worker dihentikan; sesi ditutup.");
    return "stopped";
  }

  /**
   * Tutup sesi karena chat tidak bisa dibaca. Sesi yang belum sempat membaca satu pesan pun (mis. chat ternyata
   * sudah selesai saat worker baru menyala) dihapus saja supaya tidak muncul sebagai sesi kosong di dashboard.
   */
  private async closeSession(sessionId: string, endedAt: Date): Promise<void> {
    const removed = await prisma.liveSession.deleteMany({ where: { id: sessionId, status: "ACTIVE", processedUntil: 0 } });
    if (removed.count === 0) await endSession(sessionId, endedAt);
  }

  private loadSession(sessionId: string): Promise<SessionWithContext | null> {
    return prisma.liveSession.findUnique({ where: { id: sessionId }, include: sessionInclude });
  }

  /** Nilai pesan satu halaman dan tulis hasilnya. Mengembalikan lama timeout per pesan untuk tindakan berikutnya. */
  private async processPage(
    session: SessionWithContext,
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
    });

    if (messages.length > 0) {
      const counts = logs.reduce<Record<string, number>>((acc, l) => ({ ...acc, [l.action]: (acc[l.action] ?? 0) + 1 }), {});
      const detail = Object.entries(counts).map(([action, n]) => `${ACTION_LABEL[action] ?? action} ${n}`).join(", ");
      this.log(`${messages.length} pesan diperiksa · ${logs.length} terdeteksi${detail ? ` (${detail})` : ""} · kuota API ${this.quota.usedToday}/${this.quota.budget}`);
      for (const l of logs) this.log(`  ✗ ${ACTION_LABEL[l.action]} · ${l.authorName}: ${truncate(l.message, 70)}  [${l.detectionLayer}: ${l.matchedRule ?? "-"}]`);
    }
    return output.timeoutSeconds;
  }

  /** Kirim tindakan berstatus PENDING ke YouTube dan catat hasilnya per log. */
  private async applyPending(session: SessionWithContext, liveChatId: string, timeouts: ReadonlyMap<string, number>): Promise<void> {
    const pending = await prisma.moderationLog.findMany({
      where: { sessionId: session.id, actionStatus: "PENDING" },
      orderBy: { createdAt: "asc" },
      take: 200,
      select: { id: true, youtubeMessageId: true, authorId: true, authorName: true, action: true },
    });
    if (pending.length === 0) return;

    const policy = actionPolicySchema.safeParse(session.channel.settings?.actionPolicy).data ?? DEFAULT_ACTION_POLICY;
    const defaultTimeout = policy.steps.find((s) => s.action === "TIMEOUT")?.timeoutSeconds ?? 300;
    // Akun yang akan di-ban permanen tidak perlu timeout lebih dulu (hemat 200 unit kuota).
    const banning = new Set(pending.filter((l) => l.action === "BAN").map((l) => l.authorId));

    for (const log of pending) {
      let status: ActionStatus = "APPLIED";
      let error: string | null = null;
      try {
        if (log.action !== "FLAG") {
          if (!this.quota.canAfford("liveChatMessages.delete")) throw new QuotaShortage("pesan tidak dihapus");
          await this.deleteMessage(log.youtubeMessageId);
        }
        if (log.action === "BAN" || (log.action === "TIMEOUT" && !banning.has(log.authorId))) {
          if (!this.quota.canAfford("liveChatBans.insert")) throw new QuotaShortage("pesan dihapus, tetapi akun tidak di-timeout/ban");
          await this.client.ban(liveChatId, log.authorId, log.action === "TIMEOUT" ? (timeouts.get(log.youtubeMessageId) ?? defaultTimeout) : undefined);
          if (log.action === "BAN") banning.delete(log.authorId);
        }
      } catch (caught) {
        status = "FAILED";
        error =
          caught instanceof QuotaShortage
            ? `Anggaran kuota YouTube API tidak cukup: ${caught.message}.`
            : caught instanceof YouTubeApiError
              ? `${caught.reason}: ${caught.message}`
              : (caught as Error).message;
        this.log(`  ! Gagal ${ACTION_LABEL[log.action]?.toLowerCase()} ${log.authorName}: ${error}`);
      }
      await prisma.moderationLog.update({ where: { id: log.id }, data: { actionStatus: status, actionError: error } });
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
}

class QuotaShortage extends Error {}

const ACTION_LABEL: Record<string, string> = { FLAG: "Tandai", DELETE: "Hapus", TIMEOUT: "Timeout", BAN: "Ban" };

const truncate = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/**
 * Ubah item chat YouTube menjadi pesan untuk mesin moderasi. Hanya pesan teks yang dinilai; pesan pemilik channel dan
 * moderator dilewati (YouTube juga tidak mengizinkan menghapusnya).
 */
export function toBatchMessages(items: readonly LiveChatMessageResource[], startIndex: number): BatchMessage[] {
  const messages: BatchMessage[] = [];
  for (const item of items) {
    if (item.snippet.type !== "textMessageEvent") continue;
    const author = item.authorDetails;
    if (author?.isChatOwner || author?.isChatModerator) continue;
    const authorId = author?.channelId ?? item.snippet.authorChannelId;
    const text = item.snippet.textMessageDetails?.messageText ?? item.snippet.displayMessage;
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
