/**
 * Server YouTube PALSU untuk menguji worker tanpa akun Google dan tanpa memakai kuota:
 *
 *   npm run fake-youtube -w apps/worker            (port 8790; FAKE_PORT untuk mengganti)
 *
 * Meniru bagian API yang dipakai worker: OAuth (otorisasi langsung disetujui, token, refresh), channels/videos/
 * liveBroadcasts.list, liveChatMessages.list/delete, liveChatBans.insert, termasuk perilakunya yang penting:
 * akun yang di-ban/di-timeout berhenti mengirim pesan, pesan moderator tidak bisa dihapus, satu galat 503 sesaat,
 * satu jawaban 401 di awal (memaksa penyegaran token), dan chat berakhir setelah FAKE_TOTAL pesan.
 * GET /_state memperlihatkan apa saja yang sudah dihapus/di-ban, untuk diperiksa skrip uji.
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

const PORT = Number(process.env.FAKE_PORT ?? 8790);
const TOTAL = Number(process.env.FAKE_TOTAL ?? 120);
const INTERVAL_MS = Number(process.env.FAKE_MESSAGE_MS ?? 250);
const POLL_MS = Number(process.env.FAKE_POLL_MS ?? 1000);
/** Seperti di YouTube, tiap siaran punya liveChatId sendiri; menyalakan ulang server = siaran baru. */
const CHAT_ID = process.env.FAKE_CHAT_ID ?? `fake-live-chat-${Date.now().toString(36)}`;
const VIDEO_ID = "fakeVideo01";
/** Siaran tetap tercantum "live" setelah chat selesai, seperti jeda di YouTube sungguhan. */
const LINGER = process.env.FAKE_LINGER === "1";
/** Rentang detik sejak server menyala saat stream "offline" (mis. "5-9"). Chat tetap berjalan. */
const OFFLINE = /^(\d+)-(\d+)$/.exec(process.env.FAKE_OFFLINE ?? "");
/** Pada pembacaan chat ke-N, jawab 401 lalu gagalkan satu penyegaran token berikutnya (galat sementara). */
const REAUTH_AT = Number(process.env.FAKE_REAUTH_AT ?? 0);

type Author = { channelId: string; displayName: string; isChatOwner?: boolean; isChatModerator?: boolean };
const viewer = (n: number): Author => ({ channelId: `UC_viewer_${n}`, displayName: `Penonton ${n}` });
const BOT_A: Author = { channelId: "UC_bot_a", displayName: "Info Promo" };
const BOT_B: Author = { channelId: "UC_bot_b", displayName: "Admin Event" };
const BOT_C: Author = { channelId: "UC_bot_c", displayName: "Hadiah Gratis" };
const NAMED_BOT: Author = { channelId: "UC_named", displayName: "GACOR88 OFFICIAL" };
const PROTECTED: Author = { channelId: "UC_protected", displayName: "Akun Terlindungi" };
const MOD: Author = { channelId: "UC_mod", displayName: "Moderator Tim", isChatModerator: true };
const OWNER: Author = { channelId: "UC_owner", displayName: "Pemilik Channel", isChatOwner: true };

const NORMAL = [
  "halo bang dari bandung hadir",
  "mantap mainnya bang lanjut terus",
  "itu musuhnya di belakang awas",
  "kapan main bareng viewers lagi bang",
  "wkwk ngakak parah barusan",
  "bang request lagu dong habis ini",
  "gg banget clutch nya",
  "nonton sambil makan siang nih",
];
const SPAM = [
  "S L O T  G A C O R hari ini wajib coba",
  "dep0 10rb lgsg dpt bonus di slot88",
  "𝐒𝐋𝐎𝐓 𝐆𝐀𝐂𝐎𝐑 𝐌𝐀𝐗𝐖𝐈𝐍 daftar sekarang",
  "bocoran sl0t pola pasti menang wd jutaan",
];

/** Penulis dan teks pesan ke-i (deterministik). */
function scriptAt(i: number): { author: Author; text: string } {
  // Tiga spam beruntun dari satu akun dalam satu halaman: hapus → timeout → ban sekaligus.
  if (i >= 40 && i <= 42) return { author: BOT_C, text: SPAM[(i + 1) % SPAM.length]! };
  if (i % 10 === 3) return { author: i % 20 === 3 ? BOT_A : BOT_B, text: SPAM[i % SPAM.length]! };
  if (i === 7) return { author: NAMED_BOT, text: "halo kak salam kenal" };
  if (i === 11) return { author: PROTECTED, text: SPAM[1]! };
  if (i === 15) return { author: MOD, text: "contoh spam: slot gacor maxwin (jangan dihapus, ini moderator)" };
  if (i === 19) return { author: OWNER, text: "makasih yang sudah mampir, slot gacor itu penipuan ya" };
  return { author: viewer(i % 9), text: NORMAL[i % NORMAL.length]! };
}

const startedAt = Date.now();
const state = {
  deleted: [] as string[],
  bans: [] as { id: string; channelId: string; type: string; banDurationSeconds?: number; at: number; removedAt?: number }[],
  unbans: [] as string[],
  /** Refresh token yang dicabut lewat /revoke (tombol Putuskan channel di web). */
  revoked: [] as string[],
  calls: {} as Record<string, number>,
  rejected: [] as { method: string; reason: string }[],
  served: 0,
  ended: false,
};
const tokens = new Set<string>();
let unauthorizedOnce = true;
let unavailableOnce = true;
let failNextRefresh = false;
let listCalls = 0;

/** Apakah penulis sedang di-ban/timeout pada waktu t (pesannya tidak muncul). */
function isBlocked(channelId: string, t: number): boolean {
  return state.bans.some(
    (b) =>
      b.channelId === channelId &&
      b.at <= t &&
      (b.removedAt === undefined || t < b.removedAt) &&
      (b.type === "permanent" || t < b.at + (b.banDurationSeconds ?? 0) * 1000),
  );
}

function messagesFrom(index: number, now: number) {
  const available = Math.min(TOTAL, Math.floor((now - startedAt) / INTERVAL_MS));
  const items = [];
  let next = index;
  for (; next < available && items.length < 2000; next++) {
    const { author, text } = scriptAt(next);
    const publishedAt = startedAt + next * INTERVAL_MS;
    if (isBlocked(author.channelId, publishedAt)) continue;
    items.push({
      kind: "youtube#liveChatMessage",
      id: `msg-${next}`,
      snippet: {
        type: "textMessageEvent",
        liveChatId: CHAT_ID,
        authorChannelId: author.channelId,
        publishedAt: new Date(publishedAt).toISOString(),
        hasDisplayContent: true,
        displayMessage: text,
        textMessageDetails: { messageText: text },
      },
      authorDetails: { isChatOwner: false, isChatModerator: false, isChatSponsor: false, isVerified: false, ...author },
    });
  }
  const finished = next >= TOTAL;
  return { items, next, finished };
}

const json = (res: ServerResponse, status: number, body?: unknown) => {
  res.writeHead(status, body === undefined ? {} : { "Content-Type": "application/json; charset=utf-8" });
  res.end(body === undefined ? undefined : JSON.stringify(body));
};
const apiError = (res: ServerResponse, status: number, reason: string, message: string) =>
  json(res, status, { error: { code: status, message, errors: [{ reason, message, domain: "youtube.liveChat" }] } });

const readBody = (req: IncomingMessage) =>
  new Promise<string>((resolve) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => resolve(data));
  });

const issueToken = () => {
  const token = `fake-access-${tokens.size + 1}`;
  tokens.add(token);
  return token;
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
  const route = `${req.method} ${url.pathname}`;

  // ── OAuth ──
  if (route === "GET /o/oauth2/auth") {
    const redirect = new URL(url.searchParams.get("redirect_uri") ?? "");
    redirect.searchParams.set("code", "fake-code");
    redirect.searchParams.set("state", url.searchParams.get("state") ?? "");
    res.writeHead(302, { Location: redirect.toString() }).end();
    return;
  }
  if (route === "POST /token") {
    const form = new URLSearchParams(await readBody(req));
    if (form.get("grant_type") === "authorization_code" && (form.get("code") !== "fake-code" || !form.get("code_verifier"))) {
      return json(res, 400, { error: "invalid_grant", error_description: "kode salah" });
    }
    if (form.get("grant_type") === "refresh_token" && form.get("refresh_token") !== "fake-refresh") {
      return json(res, 400, { error: "invalid_grant", error_description: "refresh token dicabut" });
    }
    if (form.get("grant_type") === "refresh_token" && failNextRefresh) {
      failNextRefresh = false;
      return json(res, 503, { error: "temporarily_unavailable" });
    }
    return json(res, 200, {
      access_token: issueToken(),
      expires_in: 3600,
      token_type: "Bearer",
      scope: "https://www.googleapis.com/auth/youtube.force-ssl",
      ...(form.get("grant_type") === "authorization_code" ? { refresh_token: "fake-refresh" } : {}),
    });
  }
  // Profil OpenID Connect untuk "Masuk dengan Google" di web.
  if (route === "GET /userinfo") {
    const auth = req.headers.authorization?.replace(/^Bearer /, "") ?? "";
    if (!tokens.has(auth)) return json(res, 401, { error: "invalid_token" });
    return json(res, 200, {
      sub: process.env.FAKE_GOOGLE_SUB ?? "google-sub-1",
      email: process.env.FAKE_GOOGLE_EMAIL ?? "kreator.baru@gmail.com",
      email_verified: process.env.FAKE_GOOGLE_UNVERIFIED !== "1",
      name: process.env.FAKE_GOOGLE_NAME ?? "Kreator Baru",
      picture: null,
    });
  }
  if (route === "POST /revoke") {
    const token = new URLSearchParams(await readBody(req)).get("token") ?? "";
    state.revoked.push(token);
    return json(res, 200, {});
  }
  if (route === "GET /_state") return json(res, 200, { ...state, listCalls });
  if (route === "POST /_end") {
    state.ended = true;
    return json(res, 200, { ok: true });
  }

  // ── API ──
  if (!url.pathname.startsWith("/youtube/v3/")) return json(res, 404, { error: "not found" });
  const resource = url.pathname.slice("/youtube/v3/".length);
  const method = `${req.method} ${resource}`;
  state.calls[method] = (state.calls[method] ?? 0) + 1;

  const auth = req.headers.authorization?.replace(/^Bearer /, "") ?? "";
  if (unauthorizedOnce || !tokens.has(auth)) {
    unauthorizedOnce = false;
    return apiError(res, 401, "authError", "Invalid Credentials");
  }

  if (method === "GET channels") {
    return json(res, 200, {
      items: [{ id: "UC_owner", snippet: { title: "Channel Uji JagaLive", customUrl: "@ujijagalive" }, statistics: { subscriberCount: "12500" } }],
    });
  }
  // Channel yang belum pernah live: YouTube menolak dengan liveStreamingNotEnabled.
  if (method === "GET liveBroadcasts" && process.env.FAKE_LIVE_DISABLED === "1") {
    return apiError(res, 403, "liveStreamingNotEnabled", "The user is not enabled for live streaming.");
  }
  if (method === "GET liveBroadcasts") {
    return json(res, 200, {
      items: state.ended && !LINGER ? [] : [{ id: VIDEO_ID, snippet: { title: "Siaran uji (palsu)", liveChatId: CHAT_ID, channelId: "UC_owner" } }],
    });
  }
  if (method === "GET videos") {
    const live = url.searchParams.get("id") === VIDEO_ID && (!state.ended || LINGER);
    return json(res, 200, {
      items: [{ id: VIDEO_ID, snippet: { title: "Siaran uji (palsu)", channelId: "UC_owner" }, liveStreamingDetails: live ? { activeLiveChatId: CHAT_ID } : {} }],
    });
  }
  if (method === "GET liveChat/messages") {
    listCalls++;
    if (url.searchParams.get("liveChatId") !== CHAT_ID) return apiError(res, 404, "liveChatNotFound", "Live chat tidak ditemukan.");
    if (state.ended) return apiError(res, 403, "liveChatEnded", "The live chat is no longer live.");
    if (listCalls === 3 && unavailableOnce) {
      unavailableOnce = false;
      return apiError(res, 503, "backendError", "Backend Error");
    }
    if (REAUTH_AT > 0 && listCalls === REAUTH_AT) {
      failNextRefresh = true;
      return apiError(res, 401, "authError", "Invalid Credentials");
    }
    const from = Number(url.searchParams.get("pageToken") ?? 0);
    const { items, next, finished } = messagesFrom(Number.isFinite(from) ? from : 0, Date.now());
    state.served += items.length;
    const elapsedSeconds = (Date.now() - startedAt) / 1000;
    const offline = OFFLINE !== null && elapsedSeconds >= Number(OFFLINE[1]) && elapsedSeconds < Number(OFFLINE[2]);
    if (finished) {
      state.ended = true;
      items.push({
        kind: "youtube#liveChatMessage",
        id: "chat-ended",
        snippet: { type: "chatEndedEvent", liveChatId: CHAT_ID, publishedAt: new Date().toISOString() },
      } as never);
    }
    return json(res, 200, {
      items,
      nextPageToken: String(next),
      pollingIntervalMillis: POLL_MS,
      ...(finished || offline ? { offlineAt: new Date().toISOString() } : {}),
    });
  }
  if (method === "DELETE liveChat/messages") {
    const id = url.searchParams.get("id") ?? "";
    const index = Number(id.replace("msg-", ""));
    if (!id.startsWith("msg-") || !Number.isInteger(index) || index >= TOTAL) {
      return apiError(res, 404, "liveChatMessageNotFound", "Pesan tidak ditemukan.");
    }
    const { author } = scriptAt(index);
    if (author.channelId === PROTECTED.channelId || author.isChatModerator || author.isChatOwner) {
      state.rejected.push({ method, reason: "modificationNotAllowed" });
      return apiError(res, 403, "modificationNotAllowed", "Pesan ini tidak dapat dihapus.");
    }
    if (!state.deleted.includes(id)) state.deleted.push(id);
    return json(res, 204);
  }
  if (method === "POST liveChat/bans") {
    const body = JSON.parse((await readBody(req)) || "{}") as {
      snippet?: { liveChatId?: string; type?: string; banDurationSeconds?: number; bannedUserDetails?: { channelId?: string } };
    };
    const snippet = body.snippet;
    if (!snippet?.bannedUserDetails?.channelId) return apiError(res, 400, "bannedUserChannelIdRequired", "channelId wajib.");
    if (snippet.liveChatId !== CHAT_ID) return apiError(res, 404, "liveChatNotFound", "Live chat tidak ditemukan.");
    const id = `ban-${state.bans.length + 1}`;
    state.bans.push({ id, channelId: snippet.bannedUserDetails.channelId, type: snippet.type ?? "permanent", banDurationSeconds: snippet.banDurationSeconds, at: Date.now() });
    return json(res, 200, { kind: "youtube#liveChatBan", id, snippet });
  }
  if (method === "DELETE liveChat/bans") {
    const ban = state.bans.find((b) => b.id === url.searchParams.get("id") && b.removedAt === undefined);
    if (!ban) return apiError(res, 404, "liveChatBanNotFound", "Ban tidak ditemukan.");
    ban.removedAt = Date.now();
    state.unbans.push(ban.id);
    return json(res, 204);
  }
  return apiError(res, 404, "notFound", `Tidak ditiru: ${method}`);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`YouTube palsu siap di http://127.0.0.1:${PORT}  (${TOTAL} pesan, 1 pesan per ${INTERVAL_MS} ms)`);
  console.log(`Arahkan worker ke sini: YOUTUBE_API_BASE=http://127.0.0.1:${PORT}/youtube/v3 YOUTUBE_TOKEN_URL=http://127.0.0.1:${PORT}/token YOUTUBE_AUTH_URL=http://127.0.0.1:${PORT}/o/oauth2/auth`);
});
