import { z } from "zod";

import { getAuthState } from "@/lib/auth/dal";
import { rateLimit } from "@/lib/rate-limit";
import { forgetScan } from "@/lib/scan/cache";
import { ownsChannel } from "@/lib/scan/ownership";
import { rejectComments, videoChannelId, YoutubeConnectionError } from "@/lib/youtube/connection";

export const maxDuration = 30;

const bodySchema = z.object({
  videoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
  commentIds: z
    .array(z.string().regex(/^[A-Za-z0-9_.-]{6,120}$/))
    .min(1)
    .max(200),
  banAuthor: z.boolean().default(false),
});

const LIMIT = { max: 5, windowMs: 60_000 };

export interface ModerateResponse {
  rejected: string[];
  failed: { id: string; reason: string }[];
}

/**
 * Hapus (tolak) komentar dari video milik channel pengguna, dipilih dari hasil Cek Video. Kepemilikan diperiksa di
 * sini: channel pemilik video (dibaca dengan izin YouTube pengguna) harus salah satu channel yang ia hubungkan.
 */
export async function POST(request: Request) {
  const { user } = await getAuthState();
  if (!user) return Response.json({ error: "Masuk dulu." }, { status: 401 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Pilih komentar yang ingin dihapus." }, { status: 400 });
  const { videoId, commentIds, banAuthor } = parsed.data;

  const limit = rateLimit(`scan-moderate:${user.id}`, LIMIT);
  if (!limit.allowed) {
    return Response.json({ error: "Terlalu sering. Coba lagi sebentar lagi." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }

  try {
    const channelId = await videoChannelId(user.id, videoId);
    if (!channelId || !(await ownsChannel(user.id, channelId))) {
      return Response.json({ error: "Komentar hanya bisa dihapus dari video di channel milikmu yang sudah terhubung." }, { status: 403 });
    }
    const result = await rejectComments(user.id, [...new Set(commentIds)], banAuthor);
    if (result.rejected.length > 0) forgetScan(videoId);
    return Response.json(result satisfies ModerateResponse);
  } catch (e) {
    if (e instanceof YoutubeConnectionError) {
      if (e.code === "not-connected" || e.code === "revoked") {
        return Response.json({ error: "Izin YouTube belum tersambung. Hubungkan ulang di Pengaturan → Channel & Bot." }, { status: 409 });
      }
      if (e.code === "config") return Response.json({ error: e.message }, { status: 503 });
      return Response.json({ error: e.message }, { status: 502 });
    }
    console.error("hapus komentar gagal", e);
    return Response.json({ error: "Gagal menghapus komentar. Coba lagi." }, { status: 500 });
  }
}
