"use server";

import { prisma } from "@jagalive/db";

import { requireUser } from "@/lib/auth/dal";

/** Tandai semua notifikasi sampai sekarang sebagai sudah dibaca (satu penanda waktu per pengguna). */
export async function markNotificationsSeen(): Promise<void> {
  const user = await requireUser();
  await prisma.user.update({ where: { id: user.id }, data: { notificationsSeenAt: new Date() } });
}
