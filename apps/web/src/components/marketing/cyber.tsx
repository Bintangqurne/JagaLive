import { cn } from '@/lib/utils';

/** Label kecil di atas judul section, mis. "CARA KERJA". */
export function SectionTag({ label, className }: { label: string; className?: string }) {
  return (
    <p className={cn('text-primary flex items-center gap-2 font-mono text-xs tracking-[0.25em] uppercase', className)}>
      <span className="bg-primary inline-block size-1.5 shadow-[0_0_8px_var(--primary)]" aria-hidden="true" />
      {label}
    </p>
  );
}

/** Judul halaman sekunder (docs, changelog, legal): label kecil, judul, deskripsi, dan grid tipis di latar. */
export function PageHeader({
  tag,
  title,
  description,
  children,
  className,
}: {
  tag: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('relative isolate', className)}>
      <div
        className="cyber-grid pointer-events-none absolute -inset-x-6 -top-10 -bottom-6 -z-10 opacity-50"
        aria-hidden="true"
      />
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="space-y-3">
          <SectionTag label={tag} />
          <h1 className="text-4xl leading-tight font-semibold tracking-tight md:text-5xl">{title}</h1>
          {description ? <p className="text-muted-foreground max-w-xl text-lg leading-snug">{description}</p> : null}
        </div>
        {children}
      </div>
      <div
        className="mt-8 h-px"
        style={{ background: 'linear-gradient(to right, var(--chart-1), color-mix(in oklab, var(--chart-2) 60%, transparent), transparent)' }}
        aria-hidden="true"
      />
    </header>
  );
}

/**
 * Panel HUD: sudut terpotong dengan garis tepi bercahaya dan braket di dua sudut.
 * `tone="danger"` memakai merah (untuk hal yang berkaitan dengan spam).
 */
export function HudPanel({
  children,
  className,
  innerClassName,
  tone = 'primary',
}: {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  tone?: 'primary' | 'danger';
}) {
  const edge = tone === 'danger' ? 'var(--destructive)' : 'var(--chart-1)';
  return (
    // Pembungkus luar tidak dipotong agar `drop-shadow` (glow) tidak ikut terpotong clip-path.
    <div
      className={cn('hud group/hud relative transition-[filter] duration-300 hover:drop-shadow-[0_0_14px_var(--hud-edge)]', className)}
      style={{ '--hud-edge': `color-mix(in oklab, ${edge} 55%, transparent)` } as React.CSSProperties}
    >
      <div
        className="hud-frame clip-corner relative h-full p-px"
        style={{
          background: `linear-gradient(135deg, color-mix(in oklab, ${edge} 70%, transparent), color-mix(in oklab, var(--border) 60%, transparent) 35%, color-mix(in oklab, var(--border) 60%, transparent) 65%, color-mix(in oklab, ${edge} 45%, transparent))`,
        }}
      >
        <div className={cn('hud-body clip-corner bg-background/95 relative h-full', innerClassName)}>
          {children}
          {/* Braket sudut kanan atas & kiri bawah (sudut yang tidak terpotong). */}
          <span className="hud-bracket pointer-events-none absolute top-2 right-2 size-3 border-t border-r" style={{ borderColor: edge }} aria-hidden="true" />
          <span className="hud-bracket pointer-events-none absolute bottom-2 left-2 size-3 border-b border-l" style={{ borderColor: edge }} aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

/** Teks dengan efek glitch singkat yang berulang pelan; mati otomatis bila pengguna memilih "kurangi animasi". */
export function GlitchText({ text, className }: { text: string; className?: string }) {
  return (
    <span className={cn('cyber-glitch', className)} data-text={text}>
      {text}
    </span>
  );
}

/** Garis penghubung dengan denyut cahaya yang berjalan (horizontal di layar lebar, vertikal di ponsel). */
export function PulseLine({ orientation = 'horizontal', className }: { orientation?: 'horizontal' | 'vertical'; className?: string }) {
  const horizontal = orientation === 'horizontal';
  return (
    <div
      className={cn('pointer-events-none absolute overflow-hidden', horizontal ? 'h-px' : 'w-px', className)}
      style={{ background: 'color-mix(in oklab, var(--chart-1) 35%, transparent)' }}
      aria-hidden="true"
    >
      <span
        className={cn('cyber-pulse absolute block', horizontal ? 'top-0 h-px w-[15%]' : 'left-0 h-[15%] w-px')}
        style={{
          background: `linear-gradient(${horizontal ? 'to right' : 'to bottom'}, transparent, var(--chart-1), var(--chart-2), transparent)`,
          boxShadow: '0 0 10px var(--chart-1)',
          animation: `${horizontal ? 'cyber-pulse-x' : 'cyber-pulse-y'} 4s linear infinite`,
        }}
      />
    </div>
  );
}
