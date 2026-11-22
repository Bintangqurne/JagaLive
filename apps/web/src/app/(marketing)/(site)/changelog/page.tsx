import { Bell } from 'lucide-react';
import type { Metadata } from 'next';
import { MDXRemote } from 'next-mdx-remote/rsc';
import remarkGfm from 'remark-gfm';

import { PageHeader } from '@/components/marketing/cyber';
import { Button } from '@/components/marketing/ui/button';
import { getChangelogEntries } from '@/lib/changelog';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Changelog',
  description: 'Pembaruan pola deteksi judol di JagaLive.',
};

// MDX components for rendering
const components = {
  h2: ({ children }: { children: React.ReactNode }) => (
    <h3 className="text-accent-foreground mt-6 mb-3 font-mono text-sm tracking-[0.2em] uppercase">
      {children}
    </h3>
  ),
  p: ({ children }: { children: React.ReactNode }) => (
    <p className="text-muted-foreground text-base leading-relaxed md:text-lg">
      {children}
    </p>
  ),
  ul: ({ children }: { children: React.ReactNode }) => (
    <ul className="text-muted-foreground text-base md:text-lg">{children}</ul>
  ),
  li: ({ children }: { children: React.ReactNode }) => (
    <li className="flex items-center gap-3">
      <span className="bg-primary flex size-1.5 shrink-0" />
      <span>{children}</span>
    </li>
  ),
  code: ({ children }: { children: React.ReactNode }) => (
    <code className="bg-primary/10 text-primary border-primary/20 border px-1.5 py-0.5 font-mono text-[0.9em]">
      {children}
    </code>
  ),
};

export default async function ChangelogPage() {
  const changelogEntries = await getChangelogEntries();

  return (
    <section className="section-padding container-marketing max-w-5xl space-y-16">
      <PageHeader tag="Changelog" title="Pembaruan terbaru" description="Pembaruan pola deteksi judol dan peningkatan produk.">
        <Button
          variant="outline"
          size="sm"
          className="clip-corner-sm border-primary/40 bg-background/70 h-11 gap-2 !px-4 font-mono text-xs tracking-wider uppercase"
        >
          Berlangganan pembaruan
          <Bell className="h-4 w-4" />
        </Button>
      </PageHeader>

      <div className="[--sidebar-width:150px]">
        {/* Garis waktu: titik neon, garis putus-putus biru */}
        <div className="relative">
          {changelogEntries.map((entry, index) => (
            <div key={entry.id} className="flex gap-5 md:gap-12">
              <div className="relative mt-0.5 shrink-0 md:mt-1.5 md:w-[var(--sidebar-width)]">
                <time dateTime={entry.date} className="text-muted-foreground hidden font-mono text-sm md:inline-block">
                  {entry.displayDate}
                </time>
                <div
                  className={cn(
                    'bg-background absolute top-0 right-0 z-10 grid size-5 translate-x-1/2 rotate-45 place-items-center border',
                    index === 0 ? 'border-primary shadow-[0_0_12px_var(--primary)]' : 'border-primary/40',
                  )}
                >
                  <div className={cn('size-2', index === 0 ? 'bg-primary' : 'bg-primary/40')} />
                </div>
                <div className="absolute top-0 right-0 h-full w-px bg-[repeating-linear-gradient(to_bottom,color-mix(in_oklab,var(--chart-1)_45%,transparent)_0px,color-mix(in_oklab,var(--chart-1)_45%,transparent)_8px,transparent_12px,transparent_20px)]" />
              </div>

              <div className={cn('mb-16 flex-1', index === changelogEntries.length - 1 && 'mb-0')}>
                <time dateTime={entry.date} className="text-muted-foreground mb-6 inline-block font-mono text-sm md:hidden">
                  {entry.displayDate}
                </time>
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-2xl leading-tight font-semibold">{entry.title}</h2>
                  {index === 0 ? (
                    <span className="clip-corner-sm border-primary/40 bg-primary/10 text-primary border px-2 py-0.5 font-mono text-[0.65rem] tracking-widest uppercase">
                      Terbaru
                    </span>
                  ) : null}
                </div>

                <div className="mt-4 space-y-4">
                  <MDXRemote
                    source={entry.content}
                    components={components}
                    options={{
                      mdxOptions: {
                        remarkPlugins: [remarkGfm],
                      },
                    }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
