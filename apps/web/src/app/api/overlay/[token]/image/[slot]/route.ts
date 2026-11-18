import { prisma } from "@jagalive/db";

import { IMAGE_SLOTS, type ImageSlot } from "@/lib/donations/alert-style";

export const dynamic = "force-dynamic";

/** Gambar/GIF alert unggahan kreator untuk overlay (dilindungi token overlay). */
export async function GET(_request: Request, { params }: RouteContext<"/api/overlay/[token]/image/[slot]">) {
  const { token, slot } = await params;
  if (!(IMAGE_SLOTS as readonly string[]).includes(slot)) return new Response("Slot tidak dikenal.", { status: 404 });
  const page = await prisma.donationPage.findUnique({ where: { overlayToken: token }, select: { userId: true } });
  if (!page) return new Response("Overlay tidak ditemukan.", { status: 404 });
  const media = await prisma.alertMedia.findUnique({ where: { userId_slot: { userId: page.userId, slot: slot as ImageSlot } }, select: { data: true, type: true } });
  if (!media) return new Response("Tidak ada gambar.", { status: 404 });
  const bytes = new Uint8Array(media.data);
  return new Response(bytes, {
    headers: {
      "Content-Type": media.type,
      "Content-Length": String(bytes.byteLength),
      // URL memuat ?v=<waktu ubah>, jadi aman di-cache lama.
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
