import { prisma } from "@jagalive/db";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DonateForm } from "@/components/donations/donate-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/marketing/ui/card";
import { slugSchema } from "@/lib/donations/schemas";

// Halaman donasi publik kreator. Tidak diindeks mesin pencari secara bawaan.

async function loadPage(slug: string) {
  const parsed = slugSchema.safeParse(slug);
  if (!parsed.success) return null;
  const page = await prisma.donationPage.findUnique({
    where: { slug: parsed.data },
    select: { slug: true, displayName: true, bio: true, minAmount: true, isActive: true, user: { select: { status: true } } },
  });
  return page && page.user.status === "ACTIVE" ? page : null;
}

export async function generateMetadata({ params }: PageProps<"/d/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = await loadPage(slug);
  return { title: page ? `Donasi untuk ${page.displayName}` : "Donasi", robots: { index: false, follow: false } };
}

export default async function DonationPublicPage({ params }: PageProps<"/d/[slug]">) {
  const { slug } = await params;
  const page = await loadPage(slug);
  if (!page) notFound();

  return (
    <section className="section-padding container-marketing grid place-items-center">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle className="text-2xl">Donasi untuk {page.displayName}</CardTitle>
          {page.bio ? <p className="text-muted-foreground text-sm">{page.bio}</p> : null}
        </CardHeader>
        <CardContent>
          {page.isActive ? (
            <DonateForm
              slug={page.slug}
              displayName={page.displayName}
              minAmount={page.minAmount}
              sandbox
            />
          ) : (
            <p className="text-muted-foreground py-6 text-center text-sm" data-testid="donation-inactive">
              Halaman donasi ini sedang tidak aktif.
            </p>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
