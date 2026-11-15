import type { QuotaMethod, QuotaTracker } from "./quota";
import type { TokenProvider } from "./token";

/**
 * Klien REST minimal untuk bagian YouTube Data API v3 yang dipakai worker. Memakai fetch bawaan Node (tanpa SDK),
 * menyegarkan token sekali bila dijawab 401, dan mencatat setiap panggilan ke pencatat kuota.
 */

export class YouTubeApiError extends Error {
  constructor(
    readonly status: number,
    /** `errors[0].reason` dari respons Google, mis. liveChatEnded, quotaExceeded, modificationNotAllowed. */
    readonly reason: string,
    message: string,
  ) {
    super(message);
  }

  /** Galat sementara yang layak dicoba lagi (jaringan, 5xx, rate limit). */
  get retryable(): boolean {
    return this.status === 0 || this.status >= 500 || this.reason === "rateLimitExceeded" || this.reason === "userRateLimitExceeded";
  }
}

export interface LiveChatMessageResource {
  id: string;
  snippet: {
    type: string;
    liveChatId?: string;
    authorChannelId?: string;
    publishedAt: string;
    hasDisplayContent?: boolean;
    displayMessage?: string;
    textMessageDetails?: { messageText: string };
  };
  authorDetails?: {
    channelId: string;
    displayName: string;
    isChatOwner?: boolean;
    isChatModerator?: boolean;
    isChatSponsor?: boolean;
    isVerified?: boolean;
  };
}

export interface LiveChatPage {
  items: LiveChatMessageResource[];
  nextPageToken?: string;
  pollingIntervalMillis?: number;
  /** Ada bila siaran sudah offline. */
  offlineAt?: string;
}

export interface LiveChatTarget {
  videoId: string;
  liveChatId: string;
  title: string;
  channelId?: string;
}

interface ErrorBody {
  error?: { code?: number; message?: string; errors?: { reason?: string; message?: string }[] };
}

export class YouTubeClient {
  constructor(
    private readonly apiBase: string,
    private readonly tokens: TokenProvider,
    private readonly quota: QuotaTracker,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  private async request<T>(
    method: QuotaMethod,
    httpMethod: "GET" | "POST" | "DELETE",
    resource: string,
    query: Record<string, string | undefined>,
    body?: unknown,
  ): Promise<T> {
    const url = new URL(`${this.apiBase}/${resource}`);
    for (const [key, value] of Object.entries(query)) if (value !== undefined) url.searchParams.set(key, value);

    for (let attempt = 0; ; attempt++) {
      const token = attempt === 0 ? await this.tokens.accessToken() : await this.tokens.refresh();
      let response: Response;
      try {
        response = await this.fetchImpl(url, {
          method: httpMethod,
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
            ...(body === undefined ? {} : { "Content-Type": "application/json" }),
          },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(20_000),
        });
      } catch (error) {
        throw new YouTubeApiError(0, "network", `Gagal menghubungi YouTube: ${(error as Error).message}`);
      }
      await this.quota.spend(method);

      if (response.status === 401 && attempt === 0) continue; // token kedaluwarsa lebih awal: segarkan sekali
      if (response.status === 204) return undefined as T;
      const text = await response.text();
      if (!response.ok) {
        let parsed: ErrorBody = {};
        try {
          parsed = JSON.parse(text) as ErrorBody;
        } catch {
          // bukan JSON
        }
        const reason = parsed.error?.errors?.[0]?.reason ?? `http${response.status}`;
        throw new YouTubeApiError(response.status, reason, parsed.error?.message ?? `HTTP ${response.status} pada ${method}`);
      }
      return (text ? JSON.parse(text) : undefined) as T;
    }
  }

  /** Channel milik akun yang login (untuk memastikan akun yang benar). */
  async myChannel(): Promise<{ id: string; title: string } | null> {
    const body = await this.request<{ items?: { id: string; snippet: { title: string } }[] }>("channels.list", "GET", "channels", {
      part: "snippet",
      mine: "true",
    });
    const item = body.items?.[0];
    return item ? { id: item.id, title: item.snippet.title } : null;
  }

  /** Siaran yang sedang live milik akun yang login. */
  async activeBroadcast(): Promise<LiveChatTarget | null> {
    const body = await this.request<{
      items?: { id: string; snippet: { title: string; liveChatId?: string; channelId?: string } }[];
    }>("liveBroadcasts.list", "GET", "liveBroadcasts", { part: "snippet", broadcastStatus: "active", broadcastType: "all", maxResults: "5" });
    const item = body.items?.find((b) => b.snippet.liveChatId);
    return item ? { videoId: item.id, liveChatId: item.snippet.liveChatId!, title: item.snippet.title, channelId: item.snippet.channelId } : null;
  }

  /** Live chat dari video tertentu (mis. siaran channel lain tempat akun ini menjadi moderator). */
  async videoLiveChat(videoId: string): Promise<LiveChatTarget | null> {
    const body = await this.request<{
      items?: { id: string; snippet: { title: string; channelId: string }; liveStreamingDetails?: { activeLiveChatId?: string } }[];
    }>("videos.list", "GET", "videos", { part: "snippet,liveStreamingDetails", id: videoId });
    const item = body.items?.[0];
    const liveChatId = item?.liveStreamingDetails?.activeLiveChatId;
    return item && liveChatId ? { videoId: item.id, liveChatId, title: item.snippet.title, channelId: item.snippet.channelId } : null;
  }

  async listMessages(liveChatId: string, pageToken?: string): Promise<LiveChatPage> {
    const body = await this.request<Partial<LiveChatPage>>("liveChatMessages.list", "GET", "liveChat/messages", {
      liveChatId,
      part: "snippet,authorDetails",
      maxResults: "2000",
      pageToken,
    });
    return { items: body.items ?? [], nextPageToken: body.nextPageToken, pollingIntervalMillis: body.pollingIntervalMillis, offlineAt: body.offlineAt };
  }

  async deleteMessage(messageId: string): Promise<void> {
    await this.request<void>("liveChatMessages.delete", "DELETE", "liveChat/messages", { id: messageId });
  }

  /** Ban permanen (tanpa durasi) atau timeout (temporary + durasi detik). Mengembalikan ID ban untuk dicabut nanti. */
  async ban(liveChatId: string, channelId: string, durationSeconds?: number): Promise<string | null> {
    const body = await this.request<{ id?: string } | undefined>(
      "liveChatBans.insert",
      "POST",
      "liveChat/bans",
      { part: "snippet" },
      {
        snippet: {
          liveChatId,
          type: durationSeconds === undefined ? "permanent" : "temporary",
          ...(durationSeconds === undefined ? {} : { banDurationSeconds: durationSeconds }),
          bannedUserDetails: { channelId },
        },
      },
    );
    return body?.id ?? null;
  }

  /** Cabut ban atau timeout berdasarkan ID ban dari `ban()`. */
  async unban(banId: string): Promise<void> {
    await this.request<void>("liveChatBans.delete", "DELETE", "liveChat/bans", { id: banId });
  }
}
