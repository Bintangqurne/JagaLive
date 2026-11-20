import { prisma, type Prisma } from "@jagalive/db";

import type { BatchLog, BatchOutput } from "./moderate";

/**
 * Penulisan hasil moderasi ke database, dipakai bersama oleh web dan worker.
 * Paling banyak EMPAT query di dalam transaksi, berapa pun jumlah pesannya: pada database berlatensi tinggi
 * (mis. Neon dari region lain) transaksi yang lebih panjang melewati batas waktu dan seluruh batch gagal berulang-ulang.
 */

export interface CommitBatchInput {
  sessionId: string;
  /** Nilai `processedUntil` yang dibaca sebelum batch; klaim gagal bila proses lain sudah memajukannya. */
  expectedCursor: number;
  nextCursor: number;
  now: Date;
  output: Pick<BatchOutput, "checked" | "stats" | "removedPerAuthor" | "emergencyUntil"> & {
    logs: (BatchLog & Partial<Pick<Prisma.ModerationLogCreateManyInput, "actionStatus" | "actionError">>)[];
  };
  /** Chat yang ditampilkan di Live Monitor (sesi YouTube), ditulis dalam transaksi yang sama. */
  feed?: Omit<Prisma.LiveChatMessageCreateManyInput, "sessionId">[];
  /** Kolom sesi tambahan yang ikut ditulis bersama klaim (mis. pageToken worker). */
  sessionData?: Prisma.LiveSessionUpdateManyMutationInput;
}

/** Tulis batch secara atomik. Mengembalikan jumlah pesan yang diperiksa, atau 0 bila kalah balapan. */
export async function commitBatch({ sessionId, expectedCursor, nextCursor, now, output, sessionData, feed }: CommitBatchInput): Promise<number> {
  return prisma.$transaction(
    async (tx) => {
      // Klaim rentang pesan secara atomik sekaligus menaikkan statistik; bila kalah balapan, proses lain sudah menanganinya.
      const claim = await tx.liveSession.updateMany({
        where: { id: sessionId, status: "ACTIVE", processedUntil: expectedCursor },
        data: {
          ...sessionData,
          processedUntil: nextCursor,
          lastTickAt: now,
          messagesChecked: { increment: output.checked },
          spamDeleted: { increment: output.stats.spamDeleted },
          usersTimedOut: { increment: output.stats.usersTimedOut },
          usersBanned: { increment: output.stats.usersBanned },
          // Mode Darurat: simpan waktu berakhirnya (tanpa nilai berarti tidak diubah).
          ...(output.emergencyUntil ? { emergencyUntil: output.emergencyUntil } : {}),
        },
      });
      if (claim.count === 0) return 0;

      if (output.logs.length > 0) {
        await tx.moderationLog.createMany({ data: output.logs.map((log) => ({ ...log, sessionId })), skipDuplicates: true });
      }
      // Feed ditulis setelah log, sehingga Live Monitor tidak pernah menampilkan pesan spam sebelum vonisnya ada.
      if (feed && feed.length > 0) {
        await tx.liveChatMessage.createMany({ data: feed.map((row) => ({ ...row, sessionId })), skipDuplicates: true });
      }

      // Reputasi lintas channel: pelanggaran yang benar-benar menghapus pesan menambah catatan akun itu (satu query).
      // Diurutkan supaya dua transaksi yang menyentuh akun sama mengunci baris dengan urutan yang sama (tanpa deadlock).
      if (output.removedPerAuthor.size > 0) {
        const entries = [...output.removedPerAuthor].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
        const ids = entries.map(([id]) => id);
        const counts = entries.map(([, count]) => count);
        await tx.$executeRaw`
          INSERT INTO "SpammerReputation" ("youtubeUserId", "violationCount", "lastSeenAt")
          SELECT t.id, t.cnt, (now() at time zone 'utc')
          FROM UNNEST(${ids}::text[], ${counts}::int[]) AS t(id, cnt)
          ON CONFLICT ("youtubeUserId") DO UPDATE
            SET "violationCount" = "SpammerReputation"."violationCount" + EXCLUDED."violationCount",
                "lastSeenAt" = EXCLUDED."lastSeenAt"`;
      }
      return output.checked;
    },
    { maxWait: 10_000, timeout: 30_000 },
  );
}

/**
 * Alasan sesi berakhir. Ditampilkan di dashboard, dan dipakai worker untuk memutuskan apakah siaran yang sama boleh
 * dipantau lagi otomatis (lihat `FINAL_END_REASONS`).
 */
export type SessionEndReason =
  | "manual" // dihentikan kreator dari dashboard
  | "quota" // kuota jam live paket habis
  | "stale" // tidak ada aktivitas (tab ditutup / worker mati)
  | "chat-ended" // chat siaran berakhir
  | "offline" // stream offline terlalu lama
  | "api-quota" // kuota YouTube Data API habis
  | "stopped" // worker dihentikan (Ctrl+C)
  | "suspended" // akun disuspend admin
  | "disconnected" // channel diputuskan
  | "bot-off"; // saklar bot dimatikan (siaran yang sama dipantau lagi begitu bot diaktifkan)

/** Siaran yang sesinya berakhir karena alasan ini tidak dibuka ulang otomatis oleh worker. */
export const FINAL_END_REASONS: ReadonlySet<string> = new Set<SessionEndReason>([
  "manual",
  "quota",
  "chat-ended",
  "offline",
  "suspended",
  "disconnected",
]);

/** Tutup sesi (sekali saja), catat alasannya, tambahkan durasinya ke pemakaian kuota, dan hapus buffer chat-nya. */
export async function endSession(sessionId: string, endedAt: Date, reason: SessionEndReason = "manual"): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const session = await tx.liveSession.findUnique({
      where: { id: sessionId },
      select: { startedAt: true, channel: { select: { userId: true } } },
    });
    if (!session) return false;
    const closed = await tx.liveSession.updateMany({
      where: { id: sessionId, status: "ACTIVE" },
      data: { status: "ENDED", endedAt, endReason: reason },
    });
    if (closed.count === 0) return false; // sudah ditutup oleh proses lain
    const seconds = Math.max(0, Math.floor((endedAt.getTime() - session.startedAt.getTime()) / 1000));
    await tx.subscription.updateMany({
      where: { userId: session.channel.userId },
      data: { liveSecondsUsed: { increment: seconds } },
    });
    // Chat penonton hanya disimpan selama siaran berlangsung; pesan yang ditindak tetap ada di ModerationLog.
    await tx.liveChatMessage.deleteMany({ where: { sessionId } });
    return true;
  });
}
