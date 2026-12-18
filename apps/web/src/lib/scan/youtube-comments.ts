import "server-only";

import type { ScanAuthor, ScanComment } from "./analyze-comments";

/**
 * Mengambil data publik video YouTube lewat YouTube Data API v3 dengan API key (tanpa OAuth): info video,
 * komentar terbaru beserta balasannya, dan data channel komentator. Biaya kuota: 1 unit per panggilan
 * (videos.list 1 + commentThreads.list ≤ MAX_PAGES + channels.list ≤ 2).
 */

const API = process.env.YOUTUBE_API_BASE ?? "https://www.googleapis.com/youtube/v3";
const MAX_PAGES = 5; // ≤ 500 utas komentar
const TIMEOUT_MS = 10_000;

export class ScanError extends Error {
  constructor(
    readonly code: "not-configured" | "not-found" | "comments-disabled" | "quota" | "upstream",
    message: string,
  ) {
    super(message);
  }
}

export interface VideoInfo {
  id: string;
  title: string;
  channelTitle: string;
  channelId: string;
  publishedAt: string;
  thumbnail: string | null;
  commentCount: number | null;
  viewCount: number | null;
  live: boolean;
}

export function youtubeApiKey(): string | null {
  return process.env.YOUTUBE_API_KEY?.trim() || null;
}

async function call<T>(path: string, params: Record<string, string>): Promise<T> {
  const key = youtubeApiKey();
  if (!key) throw new ScanError("not-configured", "Pemindaian video belum diaktifkan di server ini.");
  const url = new URL(`${API}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("key", key);

  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  } catch {
    throw new ScanError("upstream", "YouTube tidak bisa dihubungi. Coba lagi sebentar lagi.");
  }
  if (res.ok) return (await res.json()) as T;

  const body = (await res.json().catch(() => null)) as { error?: { errors?: { reason?: string }[] } } | null;
  const reason = body?.error?.errors?.[0]?.reason ?? "";
  if (reason === "commentsDisabled") throw new ScanError("comments-disabled", "Komentar video ini dimatikan oleh pemiliknya.");
  if (reason === "videoNotFound" || res.status === 404) throw new ScanError("not-found", "Video tidak ditemukan atau bersifat pribadi.");
  if (reason === "quotaExceeded" || reason === "dailyLimitExceeded")
    throw new ScanError("quota", "Kuota pemindaian hari ini sudah habis. Coba lagi besok.");
  throw new ScanError("upstream", `YouTube menolak permintaan (${res.status}${reason ? `, ${reason}` : ""}).`);
}

interface CommentResource {
  id: string;
  snippet: {
    authorDisplayName?: string;
    authorChannelId?: { value?: string };
    textOriginal?: string;
    textDisplay?: string;
    publishedAt: string;
    likeCount?: number;
  };
}

function toScanComment(c: CommentResource, isReply: boolean): ScanComment {
  return {
    id: c.id,
    authorName: c.snippet.authorDisplayName ?? "",
    authorChannelId: c.snippet.authorChannelId?.value,
    text: c.snippet.textOriginal ?? c.snippet.textDisplay ?? "",
    publishedAt: c.snippet.publishedAt,
    likeCount: c.snippet.likeCount,
    isReply,
  };
}

export async function fetchVideo(videoId: string): Promise<VideoInfo> {
  const data = await call<{
    items?: {
      id: string;
      snippet: { title: string; channelTitle: string; channelId: string; publishedAt: string; liveBroadcastContent?: string; thumbnails?: Record<string, { url: string }> };
      statistics?: { commentCount?: string; viewCount?: string };
    }[];
  }>("videos", { part: "snippet,statistics", id: videoId });
  const v = data.items?.[0];
  if (!v) throw new ScanError("not-found", "Video tidak ditemukan atau bersifat pribadi.");
  const thumbs = v.snippet.thumbnails ?? {};
  return {
    id: v.id,
    title: v.snippet.title,
    channelTitle: v.snippet.channelTitle,
    channelId: v.snippet.channelId,
    publishedAt: v.snippet.publishedAt,
    thumbnail: (thumbs.medium ?? thumbs.high ?? thumbs.default)?.url ?? null,
    commentCount: v.statistics?.commentCount ? Number(v.statistics.commentCount) : null,
    viewCount: v.statistics?.viewCount ? Number(v.statistics.viewCount) : null,
    live: v.snippet.liveBroadcastContent === "live",
  };
}

export async function fetchComments(videoId: string): Promise<ScanComment[]> {
  const out: ScanComment[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const data = await call<{
      items?: { snippet: { topLevelComment: CommentResource }; replies?: { comments?: CommentResource[] } }[];
      nextPageToken?: string;
    }>("commentThreads", {
      part: "snippet,replies",
      videoId,
      maxResults: "100",
      order: "time",
      textFormat: "plainText",
      ...(pageToken ? { pageToken } : {}),
    });
    for (const thread of data.items ?? []) {
      out.push(toScanComment(thread.snippet.topLevelComment, false));
      for (const reply of thread.replies?.comments ?? []) out.push(toScanComment(reply, true));
    }
    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }
  return out;
}

/** Data channel komentator (umur channel, jumlah video). Gagal di sini tidak menggagalkan pemindaian. */
export async function fetchAuthors(channelIds: readonly string[]): Promise<ScanAuthor[]> {
  const ids = [...new Set(channelIds)].slice(0, 100);
  const out: ScanAuthor[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    try {
      const data = await call<{ items?: { id: string; snippet?: { publishedAt?: string }; statistics?: { videoCount?: string } }[] }>("channels", {
        part: "snippet,statistics",
        id: ids.slice(i, i + 50).join(","),
        maxResults: "50",
      });
      for (const c of data.items ?? [])
        out.push({ channelId: c.id, createdAt: c.snippet?.publishedAt, videoCount: c.statistics?.videoCount ? Number(c.statistics.videoCount) : undefined });
    } catch {
      break;
    }
  }
  return out;
}
