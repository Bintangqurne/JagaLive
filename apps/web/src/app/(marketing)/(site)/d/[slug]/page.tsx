import { prisma } from "@jagalive/db";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DonateForm } from "@/components/donations/donate-form";
import { HudPanel, SectionTag } from "@/components/marketing/cyber";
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
    <section className="section-padding container-marketing relative isolate grid place-items-center">
      <div className="cyber-grid pointer-events-none absolute inset-0 -z-10 opacity-60" aria-hidden="true" />
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        style={{ background: "radial-gradient(35% 40% at 50% 15%, color-mix(in oklab, var(--chart-1) 22%, transparent), transparent 70%)" }}
        aria-hidden="true"
      />
      <HudPanel
        className="w-full max-w-lg shadow-[0_0_30px_color-mix(in_oklab,var(--chart-1)_20%,transparent)]"
        innerClassName="flex flex-col gap-6 p-6 md:p-8"
      >
        <div className="space-y-2">
          <SectionTag label="Donasi" />
          <h1 className="text-2xl font-semibold tracking-tight">Donasi untuk {page.displayName}</h1>
          {page.bio ? <p className="text-muted-foreground text-sm">{page.bio}</p> : null}
        </div>
        {page.isActive ? (
          <DonateForm slug={page.slug} displayName={page.displayName} minAmount={page.minAmount} sandbox />
        ) : (
          <p className="text-muted-foreground py-6 text-center font-mono text-sm" data-testid="donation-inactive">
            Halaman donasi ini sedang tidak aktif.
          </p>
        )}
      </HudPanel>
    </section>
  );
}
