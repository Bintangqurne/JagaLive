import { prisma } from "@jagalive/db";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TickerOverlay } from "@/components/donations/ticker-overlay";
import { parsePeriod } from "@/lib/donations/period";

export const metadata: Metadata = { title: "Running text donasi", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function TickerOverlayPage({ params, searchParams }: PageProps<"/overlay/[token]/ticker">) {
  const { token } = await params;
  const query = await searchParams;
  const page = await prisma.donationPage.findUnique({ where: { overlayToken: token }, select: { userId: true } });
  if (!page) notFound();

  return (
    <>
      <style>{`html, body { background: transparent !important; overflow: hidden; } nextjs-portal { display: none !important; }`}</style>
      <TickerOverlay token={token} period={parsePeriod(typeof query.period === "string" ? query.period : null)} />
    </>
  );
}
