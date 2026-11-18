import { prisma } from "@jagalive/db";
import { NextResponse } from "next/server";

import { parsePeriod } from "@/lib/donations/period";
import { toAlertStyle } from "@/lib/donations/alert-style";
import { goalProgress, leaderboard, recentDonations } from "@/lib/donations/stats";

export const dynamic = "force-dynamic";

/** Data widget target dan leaderboard untuk overlay OBS (di-poll tiap beberapa detik). Dilindungi token overlay. */
export async function GET(request: Request, { params }: RouteContext<"/api/overlay/[token]/stats">) {
  const { token } = await params;
  const page = await prisma.donationPage.findUnique({ where: { overlayToken: token }, select: { userId: true, alertPosition: true, alertColor: true, alertAnimation: true, alertScale: true } });
  if (!page) return NextResponse.json({ error: "Overlay tidak ditemukan." }, { status: 404 });

  const period = parsePeriod(new URL(request.url).searchParams.get("period"));
  const [goal, board, recent] = await Promise.all([goalProgress(page.userId), leaderboard(page.userId, period), recentDonations(page.userId)]);
  return NextResponse.json(
    { goal, leaderboard: board, period, recent, color: toAlertStyle(page).color },
    { headers: { "Cache-Control": "no-store" } },
  );
}
