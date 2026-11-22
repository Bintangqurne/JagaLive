'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';

/** Navigasi samping dokumentasi; halaman aktif ditandai garis neon di kiri. */
export function DocsNav({ docs }: { docs: { slug: string; title: string }[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Daftar dokumen" className="flex gap-1 overflow-x-auto lg:flex-col">
      {docs.map((doc, index) => {
        const href = `/docs/${doc.slug}`;
        const active = pathname === href;
        return (
          <Link
            key={doc.slug}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative flex items-center gap-3 px-3 py-2 text-sm whitespace-nowrap transition-colors lg:items-start lg:whitespace-normal',
              'before:absolute before:inset-y-1 before:left-0 before:w-0.5 before:transition-colors',
              active
                ? 'bg-primary/10 text-foreground before:bg-primary before:shadow-[0_0_8px_var(--primary)]'
                : 'text-muted-foreground hover:bg-primary/5 hover:text-foreground before:bg-transparent',
            )}
          >
            <span className={cn('font-mono text-[0.65rem] tabular-nums lg:mt-1', active ? 'text-primary' : 'text-muted-foreground/60')}>
              {String(index + 1).padStart(2, '0')}
            </span>
            {doc.title}
          </Link>
        );
      })}
    </nav>
  );
}
