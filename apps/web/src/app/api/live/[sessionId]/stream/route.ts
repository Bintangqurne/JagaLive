import { getAuthState } from "@/lib/auth/dal";
import { advanceSession, buildFeedItems, getLiveStats, loadOwnedSession } from "@/lib/live/engine";
import { prisma } from "@jagalive/db";

// Koneksi dipotong sebelum batas serverless; EventSource menyambung ulang otomatis dan melanjutkan
// dari Last-Event-ID, sehingga pengguna tidak melihat jeda atau pesan ganda.
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const TICK_MS = 800;
const MAX_CONNECTION_MS = 50_000;
const MAX_CATCH_UP = 400;

const encoder = new TextEncoder();
const frame = (event: string, data: unknown, id?: number) =>
  encoder.encode(`${id !== undefined ? `id: ${id}\n` : ""}event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

export async function GET(request: Request, { params }: RouteContext<"/api/live/[sessionId]/stream">) {
  const { sessionId } = await params;
  const { user } = await getAuthState();
  if (!user || user.role !== "CREATOR") return new Response("Tidak diizinkan", { status: 401 });

  const session = await loadOwnedSession(sessionId, user.id);
  if (!session) return new Response("Sesi tidak ditemukan", { status: 404 });
  // Feed ini dibangkitkan dari seed Live Simulasi; sesi YouTube sungguhan dipantau worker dan dilihat di detail sesi.
  if (!session.isSimulated) return new Response("Sesi YouTube tidak memakai aliran simulasi", { status: 409 });

  // Lanjutkan dari pesan terakhir yang sudah diterima klien (Last-Event-ID atau ?after=).
  const resumeFrom = request.headers.get("last-event-id") ?? new URL(request.url).searchParams.get("after");
  const parsed = resumeFrom === null ? NaN : Number.parseInt(resumeFrom, 10);
  let nextIndex = Number.isFinite(parsed) && parsed >= -1 ? parsed + 1 : session.processedUntil;
  nextIndex = Math.max(nextIndex, session.processedUntil - MAX_CATCH_UP);

  // `closed` menjadi true saat klien pergi (cancel) atau penulisan gagal. Selama tidak ada klien,
  // loop berhenti sehingga sesi tidak lagi "dipantau" (dan kuota tidak terpakai) tanpa penonton.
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

      const startedAt = Date.now();
      send(encoder.encode("retry: 1500\n\n"));
      try {
        while (!closed && !request.signal.aborted && Date.now() - startedAt < MAX_CONNECTION_MS) {
          const outcome = await advanceSession(session.id);
          const row = await prisma.liveSession.findUnique({
            where: { id: session.id },
            select: { processedUntil: true, status: true },
          });
          if (!row) break;

          const items = await buildFeedItems(session, nextIndex, row.processedUntil);
          nextIndex = Math.max(nextIndex, row.processedUntil);
          for (const item of items) send(frame("message", item, item.index));

          const stats = await getLiveStats(session.id);
          if (stats) send(frame("stats", stats));

          if (row.status === "ENDED" || outcome.state !== "active") {
            send(frame("ended", { reason: outcome.endedBy ?? "manual" }));
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, TICK_MS));
        }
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
