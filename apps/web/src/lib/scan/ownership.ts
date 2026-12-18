import "server-only";

import { prisma } from "@jagalive/db";

/**
 * Status hapus-komentar untuk hasil Cek Video, dihitung per pengguna (tidak ikut disimpan di cache hasil):
 * - "owner": video milik channel pengguna yang izin YouTube-nya tersambung, sehingga komentar bisa dihapus dari sini.
 * - "owner-not-connected": video milik channel pengguna, tapi izin YouTube belum/tidak tersambung.
 * - "demo": data contoh; penghapusan hanya disimulasikan.
 * - "none": bukan video milik pengguna.
 */
export type ScanModeration = "owner" | "owner-not-connected" | "demo" | "none";

export async function ownsChannel(userId: string, youtubeChannelId: string): Promise<boolean> {
  const channel = await prisma.channel.findFirst({ where: { userId, youtubeChannelId }, select: { id: true } });
  return channel !== null;
}

export async function moderationFor(userId: string, videoChannelId: string, sample: boolean): Promise<ScanModeration> {
  if (sample) return "demo";
  if (!(await ownsChannel(userId, videoChannelId))) return "none";
  const connection = await prisma.youtubeConnection.findUnique({ where: { userId }, select: { userId: true } });
  return connection ? "owner" : "owner-not-connected";
}
