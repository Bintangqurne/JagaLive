import "server-only";

import { floodKey } from "@jagalive/detection";

import { advanceSession, buildFeedItems, findActiveSession, findActiveYoutubeSession } from "@/lib/live/engine";
import type { FeedItem } from "@/lib/live/types";
import { youtubeFeedItems } from "@/lib/live/youtube";

export interface CleanChatMessage {
  id: string;
  name: string;
  text: string;
  /** Pemilik channel / moderator diberi lencana. */
  role: "owner" | "moderator" | null;
  /** ISO 8601 */
  at: string;
}

export interface CleanChat {
  /** Ada siaran (YouTube atau Live Simulasi) yang sedang dipantau. */
  live: boolean;
  messages: CleanChatMessage[];
}

/**
 * Pesan yang lolos moderasi: tanpa vonis, atau vonisnya dibatalkan kreator ("bukan spam"). Pesan yang ditandai,
 * dihapus, di-timeout, atau di-ban tidak pernah dikirim ke overlay.
 */
export function isClean(item: Pick<FeedItem, "verdict">): boolean {
  return item.verdict === null || item.verdict.undone;
}

/**
 * Saring feed untuk layar stream. Banjir baru terdeteksi setelah beberapa salinan, jadi begitu satu salinan ditindak,
 * salinan sebelumnya yang sempat lolos ikut disembunyikan.
 */
export function cleanItems<T extends Pick<FeedItem, "verdict" | "text">>(items: readonly T[]): T[] {
  const flooded = new Set(items.filter((i) => i.verdict && !i.verdict.undone && i.verdict.layer === "FLOOD").map((i) => floodKey(i.text)));
  return items.filter((item) => isClean(item) && !(flooded.size > 0 && flooded.has(floodKey(item.text))));
}

const toMessage = (item: FeedItem): CleanChatMessage => ({ id: item.id, name: item.authorName, text: item.text, role: item.role ?? null, at: item.at });

/**
 * Chat bersih terbaru untuk overlay. Siaran YouTube diutamakan; bila tidak ada, dipakai Live Simulasi (berguna untuk
 * mencoba overlay tanpa live sungguhan). Pesan dibaca dari feed yang sudah ditulis worker/simulasi bersama vonisnya,
 * jadi pesan spam tidak pernah sempat tampil.
 */
export async function cleanChat(userId: string, limit = 20): Promise<CleanChat> {
  const youtube = await findActiveYoutubeSession(userId);
  if (youtube) {
    const items = await youtubeFeedItems(youtube.id, { last: limit * 3 });
    return { live: true, messages: cleanItems(items).slice(-limit).map(toMessage) };
  }

  const simulation = await findActiveSession(userId);
  if (simulation) {
    // Simulasi maju saat ada yang menonton (Live Monitor atau overlay ini); aman dipanggil bersamaan.
    await advanceSession(simulation.id);
    const to = (await findActiveSession(userId))?.processedUntil ?? simulation.processedUntil;
    const items = await buildFeedItems(simulation, Math.max(0, to - limit * 3), to);
    return { live: true, messages: cleanItems(items).slice(-limit).map(toMessage) };
  }

  return { live: false, messages: [] };
}
