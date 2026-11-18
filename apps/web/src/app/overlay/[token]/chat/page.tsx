import { prisma } from "@jagalive/db";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ChatOverlay } from "@/components/donations/chat-overlay";

export const metadata: Metadata = { title: "Live chat bersih", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// ?max=<n> mengatur jumlah pesan yang tampil (3–30, bawaan 10).
export default async function ChatOverlayPage({ params, searchParams }: PageProps<"/overlay/[token]/chat">) {
  const { token } = await params;
  const query = await searchParams;
  const page = await prisma.donationPage.findUnique({ where: { overlayToken: token }, select: { userId: true } });
  if (!page) notFound();
  const max = Math.min(30, Math.max(3, Number(query.max) || 10));

  return (
    <>
      <style>{`html, body { background: transparent !important; overflow: hidden; } nextjs-portal { display: none !important; }`}</style>
      <ChatOverlay token={token} max={max} />
    </>
  );
}
