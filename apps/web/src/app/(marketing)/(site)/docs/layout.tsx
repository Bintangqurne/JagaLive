import Link from "next/link";

import { getDocs } from "@/lib/content";

export default async function DocsLayout({ children }: { children: React.ReactNode }) {
  const docs = await getDocs();
  return (
    <div className="container-marketing grid grid-cols-[minmax(0,1fr)] gap-10 py-10 lg:grid-cols-[14rem_minmax(0,1fr)] lg:py-16">
      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <p className="text-muted-foreground mb-3 text-xs font-semibold tracking-wider uppercase">Dokumentasi</p>
        <nav aria-label="Daftar dokumen" className="flex gap-1 overflow-x-auto lg:flex-col">
          {docs.map((doc) => (
            <Link
              key={doc.slug}
              href={`/docs/${doc.slug}`}
              className="text-muted-foreground hover:bg-accent hover:text-foreground rounded-md px-3 py-2 text-sm whitespace-nowrap transition-colors"
            >
              {doc.title}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
