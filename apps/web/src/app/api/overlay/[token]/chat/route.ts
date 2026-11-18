import { prisma } from "@jagalive/db";
import { NextResponse } from "next/server";

import { cleanChat } from "@/lib/donations/chat-feed";

export const dynamic = "force-dynamic";

/** Live chat yang sudah disaring JagaLive untuk overlay OBS (di-poll tiap ±2 detik). Dilindungi token overlay. */
export async function GET(_request: Request, { params }: RouteContext<"/api/overlay/[token]/chat">) {
  const { token } = await params;
  const page = await prisma.donationPage.findUnique({ where: { overlayToken: token }, select: { userId: true } });
  if (!page) return NextResponse.json({ error: "Overlay tidak ditemukan." }, { status: 404 });
  return NextResponse.json(await cleanChat(page.userId), { headers: { "Cache-Control": "no-store" } });
}
