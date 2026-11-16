import { prisma } from "@jagalive/db";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AlertOverlay } from "@/components/donations/alert-overlay";

// Halaman untuk browser source OBS: rahasia di URL, tidak diindeks, latar transparan.
// ?preview=1 dipakai pratinjau di dashboard: menampilkan status sambungan.
export const metadata: Metadata = { title: "Alert donasi", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AlertOverlayPage({ params, searchParams }: PageProps<"/overlay/[token]/alert">) {
  const { token } = await params;
  const query = await searchParams;
  const page = await prisma.donationPage.findUnique({ where: { overlayToken: token }, select: { userId: true } });
  if (!page) notFound();

  return (
    <>
      <style>{`html, body { background: transparent !important; overflow: hidden; } nextjs-portal { display: none !important; }`}</style>
      <AlertOverlay token={token} preview={query.preview === "1"} />
    </>
  );
}
