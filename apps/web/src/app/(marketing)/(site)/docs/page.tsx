import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { getDocs } from "@/lib/content";

export const metadata: Metadata = {
  title: "Dokumentasi",
  description: "Panduan onboarding, menambahkan bot moderator, pengaturan filter, dan FAQ JagaLive.",
};

export default async function DocsIndexPage() {
  const docs = await getDocs();
  return (
    <div>
      <h1 className="text-4xl font-semibold tracking-tight">Dokumentasi</h1>
      <p className="text-muted-foreground mt-3 max-w-xl">Semua yang kamu perlukan untuk menjaga live chat-mu dari spam judol.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {docs.map((doc) => (
          <Link key={doc.slug} href={`/docs/${doc.slug}`} className="glow-card hover:border-primary/50 group rounded-2xl p-5 transition-colors">
            <h2 className="flex items-center justify-between font-semibold">
              {doc.title}
              <ArrowRight className="text-muted-foreground size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </h2>
            <p className="text-muted-foreground mt-2 text-sm">{doc.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
