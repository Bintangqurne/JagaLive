import { z } from "zod";

import { getAuthState } from "@/lib/auth/dal";
import { rateLimit } from "@/lib/rate-limit";
import { analyzeComments } from "@/lib/scan/analyze-comments";
import { cachedScan, rememberScan, type ScanResult } from "@/lib/scan/cache";
import { moderationFor, type ScanModeration } from "@/lib/scan/ownership";
import { SAMPLE_VIDEO, sampleComments } from "@/lib/scan/sample";
import { fetchAuthors, fetchComments, fetchVideo, ScanError, youtubeApiKey } from "@/lib/scan/youtube-comments";
import { parseYouTubeVideoId } from "@/lib/scan/youtube-url";

export const maxDuration = 30;

const bodySchema = z.object({ url: z.string().trim().min(1).max(500) });

/** Per akun dan semua akun digabung: kuota YouTube API (10.000 unit/hari) dipakai bersama. */
const LIMIT = { max: 6, windowMs: 60_000 };
const GLOBAL_LIMIT = { max: 60, windowMs: 60_000 };

export interface ScanResponse extends ScanResult {
  /** Apakah pengguna ini bisa menghapus komentar video tersebut dari halaman Cek Video. */
  moderation: ScanModeration;
}

/**
 * Fitur "Cek Video" (khusus pengguna yang login): memindai komentar terbaru sebuah video YouTube untuk spam judol dan
 * indikasi komentar terkoordinasi (buzzer). `url: "contoh"` memakai data tiruan dan tidak memakai kuota.
 */
export async function POST(request: Request) {
  const { user } = await getAuthState();
  if (!user) return Response.json({ error: "Masuk dulu untuk memakai Cek Video." }, { status: 401 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Tempel link video YouTube." }, { status: 400 });

  const respond = async (data: ScanResult) =>
    Response.json({ ...data, moderation: await moderationFor(user.id, data.video.channelId, data.sample) } satisfies ScanResponse);

  if (parsed.data.url.toLowerCase() === "contoh") {
    const { comments, authors } = sampleComments();
    return respond({ video: SAMPLE_VIDEO, sample: true, scannedAt: new Date().toISOString(), report: analyzeComments(comments, authors) });
  }

  const videoId = parseYouTubeVideoId(parsed.data.url);
  if (!videoId) return Response.json({ error: "Link tidak dikenali. Contoh: https://www.youtube.com/watch?v=… atau youtu.be/…" }, { status: 400 });

  const hit = cachedScan(videoId);
  if (hit) return respond(hit);

  if (!youtubeApiKey()) {
    return Response.json({ error: "Pemindaian video sungguhan belum diaktifkan di server ini. Coba tombol “Coba contoh”." }, { status: 503 });
  }

  const own = rateLimit(`scan:${user.id}`, LIMIT);
  const limit = own.allowed ? rateLimit("scan:semua", GLOBAL_LIMIT) : own;
  if (!limit.allowed) {
    return Response.json(
      { error: "Terlalu banyak pemindaian. Coba lagi sebentar lagi." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  try {
    const video = await fetchVideo(videoId);
    const comments = await fetchComments(videoId);
    const owner = { ownerChannelId: video.channelId };
    let report = analyzeComments(comments, [], Date.now(), owner);
    // Data channel hanya untuk akun di kelompok seragam (hemat kuota), lalu dinilai ulang dengan ciri akun.
    const suspects = report.coordination.clusters.flatMap((c) => c.members.map((m) => m.authorChannelId)).filter((id): id is string => !!id);
    if (suspects.length > 0) report = analyzeComments(comments, await fetchAuthors(suspects), Date.now(), owner);

    const data: ScanResult = { video, sample: false, scannedAt: new Date().toISOString(), report };
    rememberScan(videoId, data);
    return respond(data);
  } catch (e) {
    if (e instanceof ScanError) {
      const status = { "not-configured": 503, "not-found": 404, "comments-disabled": 422, quota: 503, upstream: 502 }[e.code];
      return Response.json({ error: e.message }, { status });
    }
    console.error("scan gagal", e);
    return Response.json({ error: "Pemindaian gagal. Coba lagi." }, { status: 500 });
  }
}
