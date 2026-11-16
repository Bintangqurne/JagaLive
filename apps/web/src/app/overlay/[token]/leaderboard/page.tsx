import { prisma } from "@jagalive/db";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LeaderboardOverlay } from "@/components/donations/leaderboard-overlay";
import { parsePeriod } from "@/lib/donations/period";

export const metadata: Metadata = { title: "Leaderboard donasi", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function LeaderboardOverlayPage({ params, searchParams }: PageProps<"/overlay/[token]/leaderboard">) {
  const { token } = await params;
  const query = await searchParams;
  const page = await prisma.donationPage.findUnique({ where: { overlayToken: token }, select: { userId: true } });
  if (!page) notFound();

  return (
    <>
      <style>{`html, body { background: transparent !important; overflow: hidden; } nextjs-portal { display: none !important; }`}</style>
      <LeaderboardOverlay token={token} period={parsePeriod(typeof query.period === "string" ? query.period : null)} />
    </>
  );
}
