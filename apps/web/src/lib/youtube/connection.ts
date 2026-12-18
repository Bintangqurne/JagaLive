import "server-only";

import { prisma } from "@jagalive/db";
import { decryptSecret, encryptSecret } from "@jagalive/engine";

import { googleConfig } from "@/lib/auth/google";

/**
 * Izin YouTube milik kreator (OAuth, scope youtube.force-ssl) yang diberikan lewat tombol "Hubungkan YouTube".
 * Refresh token disimpan terenkripsi; access token diminta ulang setiap kali dibutuhkan dan tidak pernah disimpan.
 * Alamat API bisa diganti (YOUTUBE_API_BASE, GOOGLE_REVOKE_URL) untuk pengujian dengan server tiruan.
 */

export const YOUTUBE_SCOPE = "https://www.googleapis.com/auth/youtube.force-ssl";

const apiBase = () => (process.env.YOUTUBE_API_BASE ?? "https://www.googleapis.com/youtube/v3").replace(/\/$/, "");
const revokeUrl = () => process.env.GOOGLE_REVOKE_URL ?? "https://oauth2.googleapis.com/revoke";

export type YoutubeErrorCode = "not-connected" | "revoked" | "config" | "api";

export class YoutubeConnectionError extends Error {
  constructor(
    message: string,
    readonly code: YoutubeErrorCode,
    readonly reason?: string,
  ) {
    super(message);
  }
}

export interface ConnectionCheck {
  label: string;
  passed: boolean;
  /** Keterangan tambahan, mis. cara memperbaiki pemeriksaan yang gagal. */
  hint?: string;
}

export interface YoutubeChannelInfo {
  id: string;
  title: string;
  thumbnail: string | null;
  handle: string | null;
  subscribers: string;
}

/** Simpan (atau ganti) izin YouTube pengguna. Refresh token dienkripsi sebelum masuk database. */
export async function saveYoutubeConnection(
  userId: string,
  grant: { googleSub: string; email: string; refreshToken: string; scope: string },
): Promise<void> {
  const data = { googleSub: grant.googleSub, email: grant.email, refreshTokenEnc: encryptSecret(grant.refreshToken), scope: grant.scope };
  await prisma.youtubeConnection.upsert({ where: { userId }, create: { userId, ...data }, update: data });
}

export async function getYoutubeConnection(userId: string) {
  return prisma.youtubeConnection.findUnique({ where: { userId }, select: { email: true, scope: true, createdAt: true } });
}

async function accessToken(userId: string): Promise<{ token: string; scope: string }> {
  const config = googleConfig();
  if (!config) throw new YoutubeConnectionError("Klien Google belum dikonfigurasi.", "config");
  const connection = await prisma.youtubeConnection.findUnique({ where: { userId } });
  if (!connection) throw new YoutubeConnectionError("Channel YouTube belum dihubungkan.", "not-connected");

  const response = await fetch(config.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      grant_type: "refresh_token",
      refresh_token: decryptSecret(connection.refreshTokenEnc),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await response.json().catch(() => ({}))) as { access_token?: string; error?: string };
  if (body.error === "invalid_grant") throw new YoutubeConnectionError("Izin YouTube sudah dicabut atau kedaluwarsa.", "revoked");
  if (!response.ok || !body.access_token) throw new YoutubeConnectionError(`Gagal memperbarui izin YouTube (${body.error ?? response.status}).`, "api");
  return { token: body.access_token, scope: connection.scope };
}

/** GET ke YouTube Data API atas nama pengguna; token diperbarui sekali bila dijawab 401. */
async function youtubeGet<T>(userId: string, resource: string, query: Record<string, string>): Promise<T> {
  const url = new URL(`${apiBase()}/${resource}`);
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
  for (let attempt = 0; ; attempt++) {
    const { token } = await accessToken(userId);
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) });
    if (response.status === 401 && attempt === 0) continue;
    const body = (await response.json().catch(() => ({}))) as T & { error?: { message?: string; errors?: { reason?: string }[] } };
    if (!response.ok) {
      const reason = body.error?.errors?.[0]?.reason ?? `http${response.status}`;
      throw new YoutubeConnectionError(body.error?.message ?? `YouTube menolak permintaan (${reason}).`, "api", reason);
    }
    return body;
  }
}

/** POST ke YouTube Data API atas nama pengguna (aksi tulis); token diperbarui sekali bila dijawab 401. */
async function youtubePost(userId: string, resource: string, query: Record<string, string>): Promise<void> {
  const url = new URL(`${apiBase()}/${resource}`);
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
  for (let attempt = 0; ; attempt++) {
    const { token } = await accessToken(userId);
    const response = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) });
    if (response.status === 401 && attempt === 0) continue;
    if (response.ok) return;
    const body = (await response.json().catch(() => ({}))) as { error?: { message?: string; errors?: { reason?: string }[] } };
    const reason = body.error?.errors?.[0]?.reason ?? `http${response.status}`;
    throw new YoutubeConnectionError(body.error?.message ?? `YouTube menolak permintaan (${reason}).`, "api", reason);
  }
}

/** Channel pemilik sebuah video, dibaca dengan izin pengguna (tanpa API key). null bila video tidak ditemukan. */
export async function videoChannelId(userId: string, videoId: string): Promise<string | null> {
  const body = await youtubeGet<{ items?: { snippet?: { channelId?: string } }[] }>(userId, "videos", { part: "snippet", id: videoId });
  return body.items?.[0]?.snippet?.channelId ?? null;
}

/**
 * Menolak (menyembunyikan) komentar di video milik channel pengguna: comments.setModerationStatus dengan
 * moderationStatus=rejected, opsional banAuthor. Hanya berhasil bila pengguna pemilik channel tempat komentar itu.
 * Biaya kuota 50 unit per panggilan; satu panggilan memuat hingga 50 ID.
 */
export async function rejectComments(
  userId: string,
  commentIds: readonly string[],
  banAuthor: boolean,
): Promise<{ rejected: string[]; failed: { id: string; reason: string }[] }> {
  const rejected: string[] = [];
  const failed: { id: string; reason: string }[] = [];
  for (let i = 0; i < commentIds.length; i += 50) {
    const batch = commentIds.slice(i, i + 50);
    try {
      await youtubePost(userId, "comments/setModerationStatus", {
        id: batch.join(","),
        moderationStatus: "rejected",
        banAuthor: banAuthor ? "true" : "false",
      });
      rejected.push(...batch);
    } catch (error) {
      if (error instanceof YoutubeConnectionError && error.code !== "api") throw error;
      const reason = error instanceof YoutubeConnectionError ? (error.reason ?? error.message) : "gagal";
      failed.push(...batch.map((id) => ({ id, reason })));
    }
  }
  return { rejected, failed };
}

const compact = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });

/** Channel YouTube milik akun Google yang memberi izin. */
export async function listMyChannels(userId: string): Promise<YoutubeChannelInfo[]> {
  const body = await youtubeGet<{
    items?: {
      id: string;
      snippet: { title: string; customUrl?: string; thumbnails?: Record<string, { url: string }> };
      statistics?: { subscriberCount?: string; hiddenSubscriberCount?: boolean };
    }[];
  }>(userId, "channels", { part: "snippet,statistics", mine: "true", maxResults: "50" });
  return (body.items ?? []).map((item) => {
    const thumbnails = item.snippet.thumbnails ?? {};
    const count = Number(item.statistics?.subscriberCount ?? NaN);
    return {
      id: item.id,
      title: item.snippet.title,
      thumbnail: thumbnails.medium?.url ?? thumbnails.default?.url ?? null,
      handle: item.snippet.customUrl ?? null,
      subscribers: item.statistics?.hiddenSubscriberCount || !Number.isFinite(count) ? "subscriber disembunyikan" : `${compact.format(count)} subscriber`,
    };
  });
}

/**
 * Tes koneksi sungguhan. Tiga pemeriksaan pertama wajib lolos; fitur live hanya peringatan karena channel boleh
 * dihubungkan sebelum live diaktifkan (YouTube bisa butuh 24 jam).
 */
export async function checkYoutubeAccess(userId: string, channelId: string): Promise<{ ok: boolean; checks: ConnectionCheck[] }> {
  const checks: ConnectionCheck[] = [];
  let scope = "";
  try {
    scope = (await accessToken(userId)).scope;
    checks.push({ label: "Izin Google masih berlaku", passed: true });
  } catch (error) {
    const code = error instanceof YoutubeConnectionError ? error.code : "api";
    checks.push({
      label: "Izin Google masih berlaku",
      passed: false,
      hint: code === "not-connected" ? "Hubungkan YouTube terlebih dahulu." : "Hubungkan ulang YouTube untuk memberi izin lagi.",
    });
    return { ok: false, checks };
  }

  const channels = await listMyChannels(userId).catch(() => null);
  const channel = channels?.find((c) => c.id === channelId);
  checks.push(
    channel
      ? { label: `Channel “${channel.title}” dapat diakses`, passed: true }
      : { label: "Channel dapat diakses", passed: false, hint: "Channel ini tidak ditemukan di akun Google yang memberi izin." },
  );
  const moderation = scope.split(" ").includes(YOUTUBE_SCOPE);
  checks.push(
    moderation
      ? { label: "Izin menghapus pesan dan menjatuhkan timeout/ban diberikan", passed: true }
      : { label: "Izin moderasi live chat", passed: false, hint: "Centang izin “Kelola akun YouTube” saat menghubungkan ulang." },
  );

  try {
    await youtubeGet(userId, "liveBroadcasts", { part: "id", broadcastStatus: "all", maxResults: "1" });
    checks.push({ label: "Fitur live streaming aktif", passed: true });
  } catch (error) {
    const reason = error instanceof YoutubeConnectionError ? error.reason : undefined;
    checks.push({
      label: "Fitur live streaming aktif",
      passed: false,
      hint:
        reason === "liveStreamingNotEnabled"
          ? "Aktifkan live di YouTube Studio → Create → Go live (bisa butuh sampai 24 jam). Moderasi langsung berjalan begitu live aktif."
          : "Belum bisa memeriksa status live; coba lagi nanti.",
    });
  }
  return { ok: checks.slice(0, 3).every((c) => c.passed), checks };
}

/** Cabut izin di Google (sebisanya) lalu hapus dari database. */
export async function disconnectYoutube(userId: string): Promise<void> {
  const connection = await prisma.youtubeConnection.findUnique({ where: { userId } });
  if (!connection) return;
  try {
    await fetch(revokeUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: decryptSecret(connection.refreshTokenEnc) }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    // Token tetap dihapus dari JagaLive walau Google tidak bisa dihubungi; kreator bisa mencabutnya di akun Google.
    console.warn("[youtube] gagal mencabut izin di Google:", error);
  }
  await prisma.youtubeConnection.delete({ where: { userId } });
}
