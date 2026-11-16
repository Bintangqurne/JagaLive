import { prisma } from "@jagalive/db";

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

const encoder = new TextEncoder();
const frame = (event: string, data: unknown, id?: number) =>
  encoder.encode(`${id !== undefined ? `id: ${id}\n` : ""}event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function GET(request: Request, { params }: RouteContext<"/api/overlay/[token]/stream">) {
  const { token } = await params;
  const page = await prisma.donationPage.findUnique({ where: { overlayToken: token } });
  if (!page) return new Response("Overlay tidak ditemukan.", { status: 404 });

  // Tanpa Last-Event-ID (koneksi pertama) mulai dari sekarang: alert lama tidak diputar ulang saat OBS dibuka.
  const lastId = Number(request.headers.get("last-event-id"));
  let cursor = Number.isFinite(lastId) && lastId > 0 ? lastId : Date.now();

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
        const current = await prisma.donationPage.findUnique({ where: { overlayToken: token } });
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
          };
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
