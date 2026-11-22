import { DocsNav } from "@/components/marketing/docs-nav";
import { getDocs } from "@/lib/content";

export default async function DocsLayout({ children }: { children: React.ReactNode }) {
  const docs = await getDocs();
  return (
    <div className="container-marketing grid grid-cols-[minmax(0,1fr)] gap-10 py-10 lg:grid-cols-[14rem_minmax(0,1fr)] lg:py-16">
      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <p className="text-primary mb-3 flex items-center gap-2 font-mono text-xs tracking-[0.25em] uppercase">
          <span className="bg-primary inline-block size-1.5 shadow-[0_0_8px_var(--primary)]" aria-hidden="true" />
          Dokumentasi
        </p>
        <div className="lg:border-border/60 lg:border-l">
          <DocsNav docs={docs.map(({ slug, title }) => ({ slug, title }))} />
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
