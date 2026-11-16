import { prisma } from "@jagalive/db";

export const dynamic = "force-dynamic";

/** Suara alert unggahan kreator untuk overlay (dilindungi token overlay). */
export async function GET(_request: Request, { params }: RouteContext<"/api/overlay/[token]/sound">) {
  const { token } = await params;
  const page = await prisma.donationPage.findUnique({ where: { overlayToken: token }, select: { customSound: true, customSoundType: true } });
  if (!page?.customSound || !page.customSoundType) return new Response("Tidak ada suara.", { status: 404 });
  const bytes = new Uint8Array(page.customSound);
  return new Response(bytes, {
    headers: { "Content-Type": page.customSoundType, "Content-Length": String(bytes.byteLength), "Cache-Control": "private, max-age=86400" },
  });
}
