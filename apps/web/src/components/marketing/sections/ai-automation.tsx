'use client';

import { Bot, LogIn, Radio, SlidersHorizontal } from 'lucide-react';
import { motion } from 'motion/react';

import { GlitchText, HudPanel, PulseLine, SectionTag } from '@/components/marketing/cyber';
import { NumberTicker } from '@/components/marketing/magicui/number-ticker';
import { PROBLEM_STATS } from '@/lib/marketing';
import { cn } from '@/lib/utils';

const STEPS = [
  { id: 'login', title: 'Daftar dengan Google', subtitle: 'Gratis, tanpa membuat password baru', icon: LogIn },
  { id: 'channel', title: 'Hubungkan channel', subtitle: 'Beri izin moderasi YouTube, bisa dicabut kapan saja', icon: Bot },
  { id: 'filter', title: 'Atur filter', subtitle: 'Pilih sensitivitas, daftar kata, dan aksi: hapus, timeout, atau ban', icon: SlidersHorizontal },
  { id: 'live', title: 'Live dengan tenang', subtitle: 'Nyalakan bot, lalu spam judol dihapus selama kamu live', icon: Radio, live: true },
];

export default function AIAutomation() {
  return (
    <section id="cara-kerja" className="section-padding container-marketing relative scroll-mt-20">
      {/* ── Cara kerja ── */}
      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-end">
        <div className="space-y-4">
          <SectionTag label="Cara kerja" />
          <h2 className="text-4xxl leading-tight font-semibold tracking-tight md:text-5xl">
            Setup lima menit, <br className="hidden md:block" />
            <span className="text-gradient">lalu live dengan tenang</span>
          </h2>
        </div>
        <p className="text-muted-foreground max-w-xl text-lg leading-snug">
          Empat langkah dari login sampai live pertama. Setelah itu JagaLive memantau live chat-mu dan menghapus spam judol
          persis seperti aturan yang kamu buat.
        </p>
      </div>

      <ol className="relative mt-12 grid gap-5 md:grid-cols-2 lg:mt-16 lg:grid-cols-4">
        {/* Jalur data yang menghubungkan keempat langkah. */}
        <PulseLine className="top-9 right-[12%] left-[12%] hidden lg:block" />
        <PulseLine orientation="vertical" className="top-6 bottom-6 left-9 md:hidden" />
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          return (
            <motion.li
              key={step.id}
              className="relative"
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, delay: index * 0.12, ease: 'easeOut' }}
            >
              <HudPanel tone={step.live ? 'danger' : 'primary'} className="h-full" innerClassName="flex flex-col gap-4 p-5">
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      'clip-corner-sm grid size-9 place-items-center border',
                      step.live ? 'border-destructive/50 bg-destructive/10 text-destructive' : 'border-primary/50 bg-primary/10 text-primary',
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="text-muted-foreground/60 font-mono text-3xl font-semibold tabular-nums">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-accent-foreground text-base font-semibold">{step.title}</h3>
                  <p className="text-muted-foreground text-sm leading-snug">{step.subtitle}</p>
                </div>
                {step.live ? (
                  <span className="text-destructive mt-auto flex items-center gap-2 font-mono text-[0.7rem] tracking-widest uppercase">
                    <span className="bg-destructive size-1.5 animate-pulse rounded-full" />
                    Memantau
                  </span>
                ) : null}
              </HudPanel>
            </motion.li>
          );
        })}
      </ol>

      {/* Hasil, ditulis seperti baris terminal. */}
      <div className="mt-8 flex justify-center">
        <div className="clip-corner-sm border-primary/40 bg-primary/5 flex max-w-full items-center gap-2 border px-4 py-3 font-mono text-xs sm:text-sm">
          <span className="text-primary">&gt;</span>
          <span className="text-muted-foreground">hasil:</span>
          <span className="text-accent-foreground truncate">chat bersih sepanjang live, tanpa satu perintah pun</span>
          <span className="cyber-caret bg-primary inline-block h-4 w-2" aria-hidden="true" />
        </div>
      </div>

      {/* ── Masalah ── */}
      <div className="mt-24 lg:mt-32">
        <div className="space-y-4 text-center">
          <SectionTag label="Data lapangan" className="justify-center" />
          <h3 className="text-3xl font-semibold tracking-tight md:text-4xl">
            Masalahnya <GlitchText text="nyata" className="text-destructive" />. Angka-angka ini bicara.
          </h3>
        </div>
        <div className="mx-auto mt-10 grid max-w-5xl grid-cols-1 gap-5 sm:grid-cols-3">
          {PROBLEM_STATS.map((stat, index) => (
            <HudPanel key={stat.label} tone={index === 1 ? 'danger' : 'primary'} innerClassName="flex h-full flex-col gap-3 p-6">
              <span className="text-muted-foreground/70 font-mono text-[0.65rem] tracking-[0.2em] uppercase">
                Data {String(index + 1).padStart(2, '0')}
              </span>
              <div className={cn('font-mono text-3xl font-semibold md:text-4xl', index === 1 ? 'text-destructive' : 'text-primary')}>
                {stat.prefix}
                <NumberTicker value={stat.value} decimalPlaces={'decimals' in stat ? stat.decimals : 0} className="text-inherit" />
                {stat.suffix}
              </div>
              <p className="text-muted-foreground text-sm text-balance">{stat.label}</p>
              <a
                href={stat.source.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-primary mt-auto font-mono text-[0.7rem] underline underline-offset-4"
              >
                src: {stat.source.name}
              </a>
            </HudPanel>
          ))}
        </div>
      </div>
    </section>
  );
}
