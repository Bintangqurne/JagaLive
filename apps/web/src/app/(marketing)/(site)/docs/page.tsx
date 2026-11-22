import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { HudPanel, PageHeader } from "@/components/marketing/cyber";
import { getDocs } from "@/lib/content";

export const metadata: Metadata = {
  title: "Dokumentasi",
  description: "Panduan onboarding, menambahkan bot moderator, pengaturan filter, dan FAQ JagaLive.",
};

export default async function DocsIndexPage() {
  const docs = await getDocs();
  return (
    <div>
      <PageHeader
        tag="Panduan"
        title="Dokumentasi"
        description="Semua yang kamu perlukan untuk menjaga live chat-mu dari spam judol."
      />
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {docs.map((doc, index) => (
          <Link key={doc.slug} href={`/docs/${doc.slug}`} className="group block">
            <HudPanel className="h-full" innerClassName="flex h-full flex-col gap-2 p-5">
              <span className="text-muted-foreground/70 font-mono text-[0.65rem] tracking-[0.2em] uppercase">
                Doc {String(index + 1).padStart(2, "0")}
              </span>
              <h2 className="group-hover:text-primary flex items-center justify-between gap-3 font-semibold transition-colors">
                {doc.title}
                <ArrowRight className="text-muted-foreground group-hover:text-primary size-4 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </h2>
              <p className="text-muted-foreground text-sm">{doc.description}</p>
            </HudPanel>
          </Link>
        ))}
      </div>
    </div>
  );
}
