import { getAuthState } from "@/lib/auth/dal";
import { advanceSession, buildFeedItems, getLiveStats, loadOwnedSession } from "@/lib/live/engine";
import { recentYoutubeVerdicts, youtubeFeedItems } from "@/lib/live/youtube";
import { prisma } from "@jagalive/db";

// Koneksi dipotong sebelum batas serverless; EventSource menyambung ulang otomatis dan melanjutkan
// dari Last-Event-ID, sehingga pengguna tidak melihat jeda atau pesan ganda.
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const TICK_MS = 800;
/** Siaran YouTube: chat ditulis worker tiap beberapa detik, jadi cukup dibaca tiap detik. */
const YOUTUBE_TICK_MS = 1_000;
const MAX_CONNECTION_MS = 50_000;
const MAX_CATCH_UP = 400;

const encoder = new TextEncoder();
const frame = (event: string, data: unknown, id?: number) =>
  encoder.encode(`${id !== undefined ? `id: ${id}\n` : ""}event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Aliran SSE dengan penanganan tutup yang sama untuk kedua mode. `closed` menjadi true saat klien pergi (cancel) atau
 * penulisan gagal; selama tidak ada klien, loop berhenti sehingga sesi tidak lagi "dipantau" tanpa penonton.
 */
function sseResponse(run: (send: (chunk: Uint8Array) => boolean, isOpen: () => boolean) => Promise<void>): Response {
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
      try {
        await run(send, () => !closed);
      } catch (error) {
        console.error("[live] stream error:", error);
        send(frame("error", { message: "Terjadi kesalahan pada aliran live." }));
      } finally {
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // stream sudah ditutup oleh klien
          }
        }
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

export async function GET(request: Request, { params }: RouteContext<"/api/live/[sessionId]/stream">) {
  const { sessionId } = await params;
  const { user } = await getAuthState();
  if (!user || user.role !== "CREATOR") return new Response("Tidak diizinkan", { status: 401 });

  const session = await loadOwnedSession(sessionId, user.id);
  if (!session) return new Response("Sesi tidak ditemukan", { status: 404 });

  // Lanjutkan dari pesan terakhir yang sudah diterima klien (Last-Event-ID atau ?after=).
  const resumeFrom = request.headers.get("last-event-id") ?? new URL(request.url).searchParams.get("after");
  const parsed = resumeFrom === null ? NaN : Number.parseInt(resumeFrom, 10);
  const startedAt = Date.now();
  const connected = (isOpen: () => boolean) => isOpen() && !request.signal.aborted && Date.now() - startedAt < MAX_CONNECTION_MS;

  if (!session.isSimulated) {
    // Siaran YouTube: chat dan vonisnya ditulis worker; indeks feed = id baris LiveChatMessage (naik terus).
    return sseResponse(async (send, isOpen) => {
      let cursor = Number.isFinite(parsed) ? parsed : -1;
      let lastVerdicts = "";
      while (connected(isOpen)) {
        const row = await prisma.liveSession.findUnique({ where: { id: session.id }, select: { status: true, endReason: true } });
        if (!row) break;

        for (const item of await youtubeFeedItems(session.id, { afterId: cursor, limit: MAX_CATCH_UP })) {
          send(frame("message", item, item.index));
          cursor = item.index;
        }
        // Status pengiriman ke YouTube (mengirim → dijalankan/gagal) berubah setelah pesan tampil.
        const verdicts = await recentYoutubeVerdicts(session.id);
        const serialized = JSON.stringify(verdicts);
        if (serialized !== lastVerdicts) {
          send(frame("verdicts", verdicts));
          lastVerdicts = serialized;
        }
        const stats = await getLiveStats(session.id);
        if (stats) send(frame("stats", stats));

        if (row.status === "ENDED") {
          send(frame("ended", { reason: row.endReason ?? "manual" }));
          break;
        }
        await sleep(YOUTUBE_TICK_MS);
      }
    });
  }

  let nextIndex = Number.isFinite(parsed) && parsed >= -1 ? parsed + 1 : session.processedUntil;
  nextIndex = Math.max(nextIndex, session.processedUntil - MAX_CATCH_UP);

  return sseResponse(async (send, isOpen) => {
    while (connected(isOpen)) {
      const outcome = await advanceSession(session.id);
      const row = await prisma.liveSession.findUnique({
        where: { id: session.id },
        select: { processedUntil: true, status: true, endReason: true },
      });
      if (!row) break;

      const items = await buildFeedItems(session, nextIndex, row.processedUntil);
      nextIndex = Math.max(nextIndex, row.processedUntil);
      for (const item of items) send(frame("message", item, item.index));

      const stats = await getLiveStats(session.id);
      if (stats) send(frame("stats", stats));

      if (row.status === "ENDED" || outcome.state !== "active") {
        send(frame("ended", { reason: outcome.endedBy ?? row.endReason ?? "manual" }));
        break;
      }
      await sleep(TICK_MS);
    }
  });
}
