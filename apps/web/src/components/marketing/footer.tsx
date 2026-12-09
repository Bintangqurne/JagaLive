import { PLAN_DEFINITIONS } from '@jagalive/shared';
import { Clapperboard, Gamepad2, GraduationCap, Mic, Music, Trophy } from 'lucide-react';
import Link from 'next/link';

import { Logo } from '@/components/brand/logo';
import { NAV_LINKS } from '@/components/marketing/nav-links';
import { GlitchText, SectionTag } from '@/components/marketing/cyber';
import { Button } from '@/components/marketing/ui/button';

const LEGAL_LINKS = [
  { name: 'Privasi', href: '/privacy' },
  { name: 'Syarat', href: '/terms' },
];

const CONTENT_ICONS = [
  { name: 'Gaming', icon: <Gamepad2 className="size-4" /> },
  { name: 'Musik', icon: <Music className="size-4" /> },
  { name: 'Talkshow & podcast', icon: <Mic className="size-4" /> },
  { name: 'Belajar online', icon: <GraduationCap className="size-4" /> },
  { name: 'Olahraga', icon: <Trophy className="size-4" /> },
  { name: 'Hiburan', icon: <Clapperboard className="size-4" /> },
];

const Footer = () => {
  return (
    <footer className="relative overflow-hidden border-t">
      {/* Latar: grid + cahaya biru/oranye dari palet merek. */}
      <div className="cyber-grid pointer-events-none absolute inset-0 -z-10 opacity-60" aria-hidden="true" />
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(60% 50% at 20% 100%, color-mix(in oklab, var(--chart-1) 28%, transparent), transparent 70%), radial-gradient(45% 40% at 90% 100%, color-mix(in oklab, var(--chart-2) 22%, transparent), transparent 70%)',
        }}
        aria-hidden="true"
      />

      <div className="section-padding container-marketing text-center">
        <SectionTag label="Untuk semua jenis konten live" className="justify-center" />

        <ul className="mx-auto mt-6 flex max-w-4xl flex-wrap items-center justify-center gap-3 lg:mt-8">
          {CONTENT_ICONS.map((item) => (
            <li
              key={item.name}
              className="clip-corner-sm border-primary/30 bg-background/60 text-accent-foreground hover:border-primary hover:text-primary flex items-center gap-2 border px-3 py-2 text-sm transition-colors"
            >
              {item.icon}
              {item.name}
            </li>
          ))}
        </ul>

        <Logo className="mt-20 justify-center lg:mt-28" iconClassName="h-12 lg:h-16" />

        <h2 className="my-8 text-3xl font-semibold tracking-tight lg:my-6 lg:text-5xl">
          Pasang sekali. <GlitchText text="Live tenang selamanya." className="text-gradient pb-[0.2em] mb-[-0.2em]" />
        </h2>

        <div className="mx-auto flex max-w-sm justify-center gap-4.5">
          <Button className="clip-corner flex-1 font-mono tracking-wider uppercase" asChild>
            <Link href="/login">Coba Demo</Link>
          </Button>
          <Button variant="secondary" className="clip-corner border-primary/40 bg-background/70 flex-1 border font-mono tracking-wider uppercase" asChild>
            <Link href="/docs">Baca Panduan</Link>
          </Button>
        </div>

        <p className="text-muted-foreground mt-4 font-mono text-xs">
          &gt; gratis {PLAN_DEFINITIONS[0]!.liveHoursQuota} jam live per bulan · tanpa kartu kredit
        </p>
      </div>

      <div className="border-t">
        <div className="container-marketing flex flex-col-reverse justify-between gap-6 py-6 font-mono text-xs lg:flex-row lg:items-center">
          <p className="text-muted-foreground flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_var(--color-emerald-500)]" aria-hidden="true" />
            © {new Date().getFullYear()} JagaLive — Dibuat untuk kreator Indonesia.
          </p>
          <nav className="flex flex-wrap items-center gap-x-6 gap-y-3" aria-label="Footer">
            {[...NAV_LINKS.map((l) => ({ name: l.label, href: l.href })), ...LEGAL_LINKS].map((link) => (
              <Link key={link.href} href={link.href} className="text-muted-foreground hover:text-primary uppercase transition-colors">
                {link.name}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
};

export { Footer };
