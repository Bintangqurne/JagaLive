'use client';
import Link from 'next/link';

import { GlitchText, HudPanel } from '@/components/marketing/cyber';
import { HeroMockup } from '@/components/marketing/sections/hero-mockup';
import { Button } from '@/components/marketing/ui/button';
import { KEY_PROMISE } from '@/lib/marketing';

export default function Hero() {
  return (
    <section className="section-padding relative overflow-hidden">
      {/* Latar: grid tipis + cahaya biru/oranye dari palet merek. */}
      <div className="cyber-grid pointer-events-none absolute inset-0 -z-10 opacity-70" aria-hidden="true" />
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(40% 45% at 85% 10%, color-mix(in oklab, var(--chart-1) 30%, transparent), transparent 70%), radial-gradient(30% 35% at 100% 40%, color-mix(in oklab, var(--chart-2) 18%, transparent), transparent 70%)',
        }}
        aria-hidden="true"
      />

      <div className="container-marketing relative">
        <div className="flex flex-col justify-between gap-10 lg:flex-row lg:items-end">
          <div className="flex max-w-3xl flex-1 flex-col items-start gap-6">
            <div className="clip-corner-sm border-primary/40 bg-primary/5 flex items-center gap-2 border px-3 py-1.5 font-mono text-xs">
              <span className="text-primary">[ BARU ]</span>
              <span className="text-muted-foreground">Pola judol diperbarui tiap minggu</span>
            </div>

            <h1 className="text-5xl leading-[1.05] font-semibold tracking-tight text-balance md:text-6xl lg:text-7xl">
              Live tenang, <GlitchText text="judol" className="text-destructive" />{' '}
              <span className="text-gradient">hilang sendiri</span>
            </h1>

            <p className="text-muted-foreground leading-snug md:text-lg lg:text-xl">
              JagaLive menghapus spam judi online dari live chat YouTube secara otomatis, selagi kamu fokus ngobrol dengan
              penonton. Tanpa moderator manual, tanpa ribet.
            </p>
          </div>

          {/* CTA Buttons */}
          <div className="space-y-3">
            <div className="flex gap-4.5">
              <Button
                className="clip-corner flex-1 font-mono tracking-wider uppercase md:min-w-45"
                asChild
              >
                <Link href="/login">Coba Demo</Link>
              </Button>
              <Button
                className="clip-corner border-primary/40 bg-background/70 flex-1 font-mono tracking-wider uppercase md:min-w-45"
                variant="outline"
                asChild
              >
                <Link href="/#demo">Uji Pesan Spam</Link>
              </Button>
            </div>
            <div className="text-muted-foreground text-center font-mono text-xs">&gt; {KEY_PROMISE}</div>
          </div>
        </div>

        {/* Mockup Live Monitor JagaLive dalam bingkai HUD */}
        <div className="mt-10 md:mt-16 lg:mt-20">
          <div className="text-muted-foreground mb-2 flex items-center justify-between font-mono text-[0.7rem] tracking-[0.2em] uppercase">
            <span>Live Monitor · Contoh tampilan</span>
            <span className="text-destructive flex items-center gap-1.5">
              <span className="bg-destructive size-1.5 animate-pulse rounded-full" /> Rec
            </span>
          </div>
          <HudPanel
            className="shadow-[0_0_30px_color-mix(in_oklab,var(--chart-1)_25%,transparent)]"
            innerClassName="overflow-hidden"
          >
            <div className="cyber-scanline pointer-events-none absolute inset-x-0 top-0 z-10 opacity-60" aria-hidden="true" />
            <HeroMockup />
          </HudPanel>
        </div>
      </div>
    </section>
  );
}
