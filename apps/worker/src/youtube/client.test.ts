import { describe, expect, it } from "vitest";

import { toBatchMessages, toFeedRows } from "../worker";
import { YouTubeApiError, YouTubeClient, type LiveChatMessageResource } from "./client";
import { QuotaTracker, quotaDay } from "./quota";
import { TokenProvider } from "./token";

const CONFIG = { clientId: "id", clientSecret: "secret", apiBase: "https://yt.test/v3", authUrl: "https://auth.test", tokenUrl: "https://token.test" };

/** fetch palsu: jawaban diambil berurutan dari daftar; setiap permintaan dicatat. */
function fakeFetch(responses: (() => Response)[]) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const impl = (async (url: string | URL, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    const next = responses.shift();
    if (!next) throw new Error("tidak ada jawaban tersisa");
    return next();
  }) as typeof fetch;
  return { impl, calls };
}
const json = (status: number, body: unknown) => () => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("YouTubeClient", () => {
  it("menyegarkan token sekali saat dijawab 401 lalu mengulang permintaan", async () => {
    const { impl, calls } = fakeFetch([
      json(401, { error: { code: 401, errors: [{ reason: "authError" }] } }),
      json(200, { access_token: "baru", expires_in: 3600 }),
      json(200, { items: [], nextPageToken: "p2", pollingIntervalMillis: 3000 }),
    ]);
    const tokens = new TokenProvider(CONFIG, { refreshToken: "r", accessToken: "lama", expiresAt: Date.now() + 3_600_000 }, null, impl);
    const quota = new QuotaTracker(100, null);
    const page = await new YouTubeClient(CONFIG.apiBase, tokens, quota, impl).listMessages("chat1", "p1");
    expect(page.nextPageToken).toBe("p2");
    expect(calls[0]!.url).toContain("liveChatId=chat1");
    expect(calls[0]!.url).toContain("pageToken=p1");
    expect((calls[2]!.init!.headers as Record<string, string>).Authorization).toBe("Bearer baru");
    expect(quota.usedToday).toBe(10); // dua panggilan list, masing-masing 5 unit
  });

  it("menerjemahkan galat Google menjadi alasan yang bisa diperiksa", async () => {
    const { impl } = fakeFetch([json(403, { error: { code: 403, message: "ended", errors: [{ reason: "liveChatEnded" }] } })]);
    const tokens = new TokenProvider(CONFIG, { refreshToken: "r", accessToken: "a", expiresAt: Date.now() + 3_600_000 }, null, impl);
    const error = await new YouTubeClient(CONFIG.apiBase, tokens, new QuotaTracker(100, null), impl).listMessages("c").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(YouTubeApiError);
    expect((error as YouTubeApiError).reason).toBe("liveChatEnded");
    expect((error as YouTubeApiError).retryable).toBe(false);
  });

  it("mengirim ban permanen tanpa durasi dan timeout dengan durasi", async () => {
    const { impl, calls } = fakeFetch([json(200, {}), json(200, {})]);
    const tokens = new TokenProvider(CONFIG, { refreshToken: "r", accessToken: "a", expiresAt: Date.now() + 3_600_000 }, null, impl);
    const client = new YouTubeClient(CONFIG.apiBase, tokens, new QuotaTracker(1000, null), impl);
    await client.ban("chat", "UC1");
    await client.ban("chat", "UC2", 300);
    const bodies = calls.map((c) => JSON.parse(String(c.init!.body)).snippet);
    expect(bodies[0]).toEqual({ liveChatId: "chat", type: "permanent", bannedUserDetails: { channelId: "UC1" } });
    expect(bodies[1]).toEqual({ liveChatId: "chat", type: "temporary", banDurationSeconds: 300, bannedUserDetails: { channelId: "UC2" } });
  });
});

describe("QuotaTracker", () => {
  it("menolak panggilan di luar anggaran dan mereset saat hari Pasifik berganti", async () => {
    let now = new Date("2026-10-17T06:00:00Z"); // 23:00 waktu Pasifik (16 Okt)
    const quota = new QuotaTracker(210, null, () => now);
    await quota.spend("liveChatBans.insert");
    expect(quota.canAfford("liveChatMessages.delete")).toBe(false);
    expect(quota.canAfford("liveChatMessages.list")).toBe(true);
    now = new Date("2026-10-17T08:00:00Z"); // 01:00 waktu Pasifik (17 Okt)
    expect(quota.remaining).toBe(210);
    expect(quotaDay(new Date("2026-10-17T06:00:00Z"))).toBe("2026-10-16");
  });
});

describe("toBatchMessages", () => {
  const item = (id: string, over: Partial<LiveChatMessageResource["snippet"]> = {}, author: Partial<NonNullable<LiveChatMessageResource["authorDetails"]>> = {}): LiveChatMessageResource => ({
    id,
    snippet: { type: "textMessageEvent", publishedAt: "2026-10-17T10:00:00Z", textMessageDetails: { messageText: `teks ${id}` }, ...over },
    authorDetails: { channelId: `UC_${id}`, displayName: `Nama ${id}`, ...author },
  });

  it("hanya pesan teks penonton; pemilik, moderator, dan event lain dilewati; indeks berurutan", () => {
    const messages = toBatchMessages(
      [
        item("a"),
        item("b", {}, { isChatOwner: true }),
        item("c", {}, { isChatModerator: true }),
        item("d", { type: "superChatEvent" }),
        item("e", { type: "tombstone", textMessageDetails: undefined }),
        item("f"),
      ],
      10,
    );
    expect(messages.map((m) => [m.id, m.index, m.authorId, m.text])).toEqual([
      ["a", 10, "UC_a", "teks a"],
      ["f", 11, "UC_f", "teks f"],
    ]);
  });

  it("feed Live Monitor memuat semua pesan teks, termasuk pemilik dan moderator beserta perannya", () => {
    const rows = toFeedRows([
      item("a"),
      item("b", {}, { isChatOwner: true }),
      item("c", {}, { isChatModerator: true }),
      item("d", { type: "superChatEvent" }),
    ]);
    expect(rows.map((r) => [r.youtubeMessageId, r.authorRole, r.text])).toEqual([
      ["a", null, "teks a"],
      ["b", "owner", "teks b"],
      ["c", "moderator", "teks c"],
    ]);
  });
});

describe("YouTubeClient: ban dan pencabutan", () => {
  it("ban mengembalikan ID ban, dan unban memakai ID itu", async () => {
    const { impl, calls } = fakeFetch([json(200, { id: "ban-xyz", snippet: {} }), () => new Response(null, { status: 204 })]);
    const tokens = new TokenProvider(CONFIG, { refreshToken: "r", accessToken: "a", expiresAt: Date.now() + 3_600_000 }, null, impl);
    const quota = new QuotaTracker(1000, null);
    const client = new YouTubeClient(CONFIG.apiBase, tokens, quota, impl);
    expect(await client.ban("chat", "UC1", 300)).toBe("ban-xyz");
    await client.unban("ban-xyz");
    expect(calls[1]!.init!.method).toBe("DELETE");
    expect(calls[1]!.url).toContain("liveChat/bans?id=ban-xyz");
    expect(quota.usedToday).toBe(400);
  });
});
