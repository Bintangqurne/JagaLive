import { prisma } from "@jagalive/db";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { GoalOverlay } from "@/components/donations/goal-overlay";

export const metadata: Metadata = { title: "Target donasi", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function GoalOverlayPage({ params }: PageProps<"/overlay/[token]/goal">) {
  const { token } = await params;
  const page = await prisma.donationPage.findUnique({ where: { overlayToken: token }, select: { userId: true } });
  if (!page) notFound();

  return (
    <>
      <style>{`html, body { background: transparent !important; overflow: hidden; } nextjs-portal { display: none !important; }`}</style>
      <GoalOverlay token={token} />
    </>
  );
}
