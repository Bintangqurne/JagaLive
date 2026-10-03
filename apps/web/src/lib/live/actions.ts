"use server";

import { prisma } from "@jagalive/db";
import { randomInt } from "node:crypto";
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
  getLiveStats,
  loadOwnedSession,
  reapStaleSessions,
  remainingQuotaForUser,
} from "./engine";
import { parseSimMessageId } from "./ids";
import type { ManualActionResult } from "./types";

const LIVE_PATH = "/dashboard/live";

/** Mulai Live Simulasi: membuat LiveSession berseed acak lalu membuka Live Monitor. */
export async function startSimulation(): Promise<void> {
  const user = await requireOnboardedCreator();
  if (process.env.DEMO_MODE !== "true") redirect(`${LIVE_PATH}?error=demo-off`);

  await reapStaleSessions(user.id);
  if (await findActiveSession(user.id)) redirect(LIVE_PATH);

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

const sessionIdSchema = z.string().min(5).max(64);

/** Berhenti: proses pesan terakhir, tutup sesi, dan catat pemakaian kuota. */
export async function stopSimulation(sessionId: string): Promise<void> {
  const user = await requireOnboardedCreator();
  const id = sessionIdSchema.safeParse(sessionId);
  if (!id.success) redirect(LIVE_PATH);

  const session = await loadOwnedSession(id.data, user.id);
  if (session && session.status === "ACTIVE") {
    const now = new Date();
    await advanceSession(session.id, now);
    await endSession(session.id, now);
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

  const result = await applyManualAction(session, parsed.data.messageId, parsed.data.kind);
  if (!result.ok) return result;

  const index = parseSimMessageId(parsed.data.messageId)?.index ?? 0;
  const [item] = await buildFeedItems(session, index, index + 1);
  const stats = await getLiveStats(session.id);
  if (!item || !stats) return { ok: false, error: "Pesan tidak ditemukan." };
  return { ok: true, item, stats };
}
