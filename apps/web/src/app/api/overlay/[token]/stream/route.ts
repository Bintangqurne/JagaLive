import { prisma } from "@jagalive/db";

import { ALERT_SOUND_IDS, type AlertSoundId } from "@/lib/donations/alert-sounds";
import { pickImageSlot, toAlertStyle, type ImageSlot } from "@/lib/donations/alert-style";
import type { OverlayAlert } from "@/lib/donations/overlay-types";
import { HIDDEN_MESSAGE_TEXT, HIDDEN_NAME_TEXT } from "@/lib/donations/schemas";

// Aliran SSE untuk overlay OBS. Koneksi dipotong sebelum batas serverless; EventSource menyambung ulang otomatis dan
// melanjutkan dari Last-Event-ID (waktu alert terakhir, ms), sehingga tidak ada alert yang terlewat atau ganda.
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const TICK_MS = 1_000;
const MAX_CONNECTION_MS = 50_000;
const HEARTBEAT_MS = 10_000;
const MAX_BATCH = 20;
/** Seberapa jauh ke belakang alert yang terlewat (saat overlay dimuat ulang) masih diputar. */
const MAX_BACKFILL_MS = 5 * 60_000;

const encoder = new TextEncoder();
const frame = (event: string, data: unknown, id?: number) =>
  encoder.encode(`${id !== undefined ? `id: ${id}\n` : ""}event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function GET(request: Request, { params }: RouteContext<"/api/overlay/[token]/stream">) {
  const { token } = await params;
  const page = await prisma.donationPage.findUnique({ where: { overlayToken: token }, omit: { customSound: true } });
  if (!page) return new Response("Overlay tidak ditemukan.", { status: 404 });

  // Posisi awal: Last-Event-ID (sambung ulang otomatis EventSource) atau ?since= (overlay dimuat ulang; disimpan di
  // browser). Tanpa keduanya mulai dari sekarang, jadi alert lama tidak diputar ulang saat OBS dibuka pertama kali.
  // Alert yang terlewat dibatasi paling lama 5 menit ke belakang supaya alert basi tidak muncul tiba-tiba.
  const now = Date.now();
  const fromHeader = Number(request.headers.get("last-event-id"));
  const fromQuery = Number(new URL(request.url).searchParams.get("since"));
  const resume = [fromHeader, fromQuery].find((n) => Number.isFinite(n) && n > 0 && n <= now);
  let cursor = resume !== undefined ? Math.max(resume, now - MAX_BACKFILL_MS) : now;

  let closed = false;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (chunk: Uint8Array): boolean => {
        if (closed) return false;
        try {
          controller.enqueue(chunk);
          return true;
        } catch {
          closed = true;
          return false;
        }
      };
      send(encoder.encode("retry: 1500\n\n"));
      send(frame("ready", { cursor }, cursor));

      const started = Date.now();
      let lastBeat = Date.now();
      while (!closed && !request.signal.aborted && Date.now() - started < MAX_CONNECTION_MS) {
        // Pengaturan dibaca ulang tiap putaran: perubahan TTS/durasi berlaku tanpa menyambung ulang.
        const current = await prisma.donationPage.findUnique({ where: { overlayToken: token }, omit: { customSound: true } });
        if (!current) {
          send(frame("gone", {}));
          break;
        }
        const rows = await prisma.donation.findMany({
          where: {
            recipientId: current.userId,
            status: "PAID",
            alertAt: { gt: new Date(cursor) },
            OR: [{ isTest: true }, { amount: { gte: current.alertMinAmount } }],
          },
          orderBy: { alertAt: "asc" },
          take: MAX_BATCH,
        });
        // Gambar yang tersedia hanya dibaca bila ada alert yang akan dikirim (tanpa data biner).
        const media =
          rows.length > 0
            ? await prisma.alertMedia.findMany({ where: { userId: current.userId }, select: { slot: true, updatedAt: true } })
            : [];
        const mediaVersion = new Map(media.map((m) => [m.slot as ImageSlot, m.updatedAt.getTime()]));
        const style = toAlertStyle(current);
        for (const d of rows) {
          const at = d.alertAt!.getTime();
          const text = d.message.trim();
          const alert: OverlayAlert = {
            id: d.id,
            key: `${d.id}:${at}`,
            name: d.nameHidden ? HIDDEN_NAME_TEXT : d.donorName,
            amount: d.amount,
            message: d.messageHidden || !text ? null : text,
            hidden: d.messageHidden,
            hiddenText: HIDDEN_MESSAGE_TEXT,
            speak: current.ttsEnabled && d.amount >= current.ttsMinAmount && !d.messageHidden && text.length > 0,
            durationSec: current.alertDurationSec,
            sound: (ALERT_SOUND_IDS as readonly string[]).includes(current.alertSound) ? (current.alertSound as AlertSoundId) : "ting",
            soundVolume: current.alertSoundVolume,
            soundVersion: current.updatedAt.getTime(),
            ttsVolume: current.ttsVolume,
            style,
            imageUrl: null,
          };
          const slot = pickImageSlot(d.amount, current.specialImageMinAmount, [...mediaVersion.keys()]);
          if (slot) alert.imageUrl = `/api/overlay/${encodeURIComponent(token)}/image/${slot}?v=${mediaVersion.get(slot)}`;
          if (!send(frame("alert", alert, at))) break;
          cursor = Math.max(cursor, at);
        }
        if (Date.now() - lastBeat >= HEARTBEAT_MS) {
          // Event ber-id menjaga posisi kursor walau tidak ada alert, supaya sambung ulang tidak kehilangan data.
          send(frame("tick", { cursor }, cursor));
          lastBeat = Date.now();
        }
        await sleep(TICK_MS);
      }
      try {
        controller.close();
      } catch {
        // sudah ditutup klien
      }
    },
    cancel() {
      closed = true;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
