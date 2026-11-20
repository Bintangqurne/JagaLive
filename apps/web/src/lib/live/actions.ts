"use server";

import { prisma } from "@jagalive/db";
import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireOnboardedCreator } from "@/lib/auth/dal";

import {
  advanceSession,
  applyManualAction,
  brandOptionsOf,
  buildFeedItems,
  endSession,
  findActiveSession,
  findActiveYoutubeSession,
  getLiveStats,
  loadOwnedSession,
  reapStaleSessions,
  remainingQuotaForUser,
} from "./engine";
import { parseSimMessageId } from "./ids";
import type { ManualActionResult } from "./types";
import { applyYoutubeManualAction, getBotStatus } from "./youtube";

const LIVE_PATH = "/dashboard/live";

/** Mulai Live Simulasi: membuat LiveSession berseed acak lalu membuka Live Monitor. */
export async function startSimulation(): Promise<void> {
  const user = await requireOnboardedCreator();
  if (process.env.DEMO_MODE !== "true") redirect(`${LIVE_PATH}?error=demo-off`);

  await reapStaleSessions(user.id);
  if (await findActiveSession(user.id)) redirect(LIVE_PATH);
  if (await findActiveYoutubeSession(user.id)) redirect(`${LIVE_PATH}?error=youtube-active`);

  const channel = await prisma.channel.findFirst({
    where: { userId: user.id, connectionStatus: "CONNECTED" },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      settings: { select: { brandProtection: true, brandBlockDisparage: true, brandBlockComparison: true } },
      wordLists: { where: { type: "BRAND" }, select: { type: true, word: true } },
    },
  });
  if (!channel) redirect(`${LIVE_PATH}?error=no-channel`);
  // Bila perlindungan merek aktif, chat simulasi ikut memuat "kampanye hitam" terhadap produk kreator.
  const brandTerms = brandOptionsOf({ channel })?.terms ?? [];

  const remaining = await remainingQuotaForUser(user.id);
  if (remaining !== null && remaining <= 0) redirect(`${LIVE_PATH}?error=quota`);

  const seed = randomInt(1, 2_000_000_000);
  const now = new Date();
  await prisma.liveSession.create({
    data: {
      channelId: channel.id,
      youtubeVideoId: `sim${seed}`,
      liveChatId: `sim-${seed}`,
      title: `Live Simulasi ${now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })} WIB`,
      startedAt: now,
      lastTickAt: now,
      isSimulated: true,
      seed,
      brandTerms: [...brandTerms],
    },
  });
  redirect(LIVE_PATH);
}

/**
 * Mulai memantau siaran YouTube yang sedang live tetapi belum dipantau (mulai otomatis mati, atau sebelumnya
 * dihentikan). Dashboard cukup membuat sesi aktif untuk chat itu; worker mengambil alih dalam ±1 detik.
 */
export async function startYoutubeMonitoring(): Promise<void> {
  const user = await requireOnboardedCreator();
  await reapStaleSessions(user.id);
  if (await findActiveYoutubeSession(user.id)) redirect(LIVE_PATH);
  if (await findActiveSession(user.id)) redirect(`${LIVE_PATH}?error=simulation-active`);

  const status = await getBotStatus(user.id);
  const channel = await prisma.channel.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
    select: { id: true, heartbeat: { select: { liveChatId: true, videoId: true, title: true } } },
  });
  const live = channel?.heartbeat;
  if (!channel || !status.canStart || !live?.liveChatId || !live.videoId) redirect(`${LIVE_PATH}?error=bot-unavailable`);

  const remaining = await remainingQuotaForUser(user.id);
  if (remaining !== null && remaining <= 0) redirect(`${LIVE_PATH}?error=quota`);

  // Lanjutkan dari posisi chat terakhir yang sudah dipantau, supaya pesan lama tidak dinilai dua kali.
  const previous = await prisma.liveSession.findFirst({
    where: { channelId: channel.id, isSimulated: false, liveChatId: live.liveChatId },
    orderBy: { startedAt: "desc" },
    select: { pageToken: true },
  });
  const now = new Date();
  await prisma.liveSession.create({
    data: {
      channelId: channel.id,
      youtubeVideoId: live.videoId,
      liveChatId: live.liveChatId,
      title: live.title,
      isSimulated: false,
      startedAt: now,
      lastTickAt: now,
      pageToken: previous?.pageToken ?? null,
    },
  });
  redirect(LIVE_PATH);
}

/**
 * Saklar bot. Aktif: worker mencari siaran live tiap menit lalu memantaunya. Mati: worker tidak memanggil YouTube
 * API sama sekali (0 unit kuota) dan siaran yang sedang dipantau dihentikan.
 */
export async function setBotEnabled(enabled: boolean): Promise<void> {
  const user = await requireOnboardedCreator();
  const on = z.boolean().parse(enabled);
  const channels = await prisma.channel.findMany({ where: { userId: user.id }, select: { id: true } });
  await prisma.channel.updateMany({ where: { userId: user.id }, data: { botEnabled: on } });
  if (!on) {
    const active = await prisma.liveSession.findMany({
      where: { channelId: { in: channels.map((c) => c.id) }, isSimulated: false, status: "ACTIVE" },
      select: { id: true },
    });
    const now = new Date();
    for (const session of active) await endSession(session.id, now, "bot-off");
  }
  revalidatePath("/dashboard", "layout");
}

const sessionIdSchema = z.string().min(5).max(64);

/**
 * Berhenti. Live Simulasi: proses pesan terakhir lalu tutup sesi. Siaran YouTube: tutup sesi; worker berhenti memantau
 * siaran itu sampai kreator menekan "Mulai pantau" lagi. Durasi sesi dicatat ke kuota jam live.
 */
export async function stopLive(sessionId: string): Promise<void> {
  const user = await requireOnboardedCreator();
  const id = sessionIdSchema.safeParse(sessionId);
  if (!id.success) redirect(LIVE_PATH);

  const session = await loadOwnedSession(id.data, user.id);
  if (session && session.status === "ACTIVE") {
    const now = new Date();
    if (session.isSimulated) await advanceSession(session.id, now);
    await endSession(session.id, now, "manual");
  }
  redirect(LIVE_PATH);
}

const manualSchema = z.object({
  sessionId: sessionIdSchema,
  messageId: z.string().max(80),
  kind: z.enum(["DELETE", "TIMEOUT", "BAN", "NOT_SPAM"]),
});

/** Aksi manual per pesan dari Live Monitor. Peran dan kepemilikan sesi diperiksa ulang di server. */
export async function manualAction(input: z.input<typeof manualSchema>): Promise<ManualActionResult> {
  const user = await requireOnboardedCreator();
  const parsed = manualSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Permintaan tidak valid." };

  const session = await loadOwnedSession(parsed.data.sessionId, user.id);
  if (!session) return { ok: false, error: "Sesi tidak ditemukan." };

  if (!session.isSimulated) {
    const result = await applyYoutubeManualAction(session, parsed.data.messageId, parsed.data.kind);
    if (!result.ok) return result;
    const stats = await getLiveStats(session.id);
    if (!stats) return { ok: false, error: "Sesi tidak ditemukan." };
    return { ok: true, item: result.item, stats };
  }

  const result = await applyManualAction(session, parsed.data.messageId, parsed.data.kind);
  if (!result.ok) return result;

  const index = parseSimMessageId(parsed.data.messageId)?.index ?? 0;
  const [item] = await buildFeedItems(session, index, index + 1);
  const stats = await getLiveStats(session.id);
  if (!item || !stats) return { ok: false, error: "Pesan tidak ditemukan." };
  return { ok: true, item, stats };
}
