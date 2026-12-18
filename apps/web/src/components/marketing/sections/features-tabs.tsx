'use client';

import { ArrowRight, Check } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';

import { MOCK_MESSAGES } from '@/components/marketing/sections/chat-data';
import { StaticChat } from '@/components/marketing/sections/chat-row';
import { HudPanel, SectionTag } from '@/components/marketing/cyber';
import { cn } from '@/lib/utils';

/* ---------- Visual untuk tiap tab (menggantikan screenshot aplikasi Plasma) ---------- */

const PANEL = 'clip-corner bg-card max-w-full overflow-hidden border-t border-l border-primary/30 shadow-2xl';

function BeforeAfterVisual() {
  const messages = MOCK_MESSAGES.slice(0, 6);
  return (
    <div className={cn(PANEL, 'grid w-[38rem] grid-cols-2 divide-x')}>
      <div>
        <p className="text-destructive border-b px-4 py-3 text-xs font-medium">Tanpa JagaLive</p>
        <StaticChat messages={messages} removeSpam={false} />
      </div>
      <div>
        <p className="border-b px-4 py-3 text-xs font-medium text-emerald-600 dark:text-emerald-400">Dengan JagaLive</p>
        <StaticChat messages={messages} removeSpam />
      </div>
    </div>
  );
}

const LOG_ROWS = [
  { author: 'GACOR_88_OFFICIAL', text: 'S L O T gacor hari ini', layer: 'Kata kunci', action: 'Hapus' },
  { author: 'Rajaslot Hoki', text: 'daftar di bit . ly/rajaslot88', layer: 'Tautan', action: 'Timeout' },
  { author: 'Info WD Cepat', text: 'wd 50jt langsung cair bro', layer: 'Regex', action: 'Hapus' },
  { author: 'Naga Emas 303', text: 'cek bio → naga303 dot xyz', layer: 'Tautan', action: 'Ban' },
  { author: 'Budi Gamer', text: 'gacor banget gamenya, gila', layer: 'Kata kunci', action: 'Dibatalkan' },
  { author: 'Mbak Cuan Online', text: 'yang mau cuan chat aku ya', layer: 'Reputasi', action: 'Hapus' },
];

function LogsVisual() {
  return (
    <div className={cn(PANEL, 'w-[38rem] text-xs')}>
      <div className="flex items-center justify-between border-b px-4 py-3">
        <span className="font-medium">Log Moderasi</span>
        <span className="text-muted-foreground">Sesi: Mabar Mobile Legends</span>
      </div>
      <div className="text-muted-foreground grid grid-cols-[1.1fr_1.6fr_0.8fr_0.8fr] gap-3 border-b px-4 py-2">
        <span>Penulis</span>
        <span>Pesan</span>
        <span>Layer</span>
        <span>Aksi</span>
      </div>
      <ul className="divide-y">
        {LOG_ROWS.map((row) => (
          <li key={row.author} className="grid grid-cols-[1.1fr_1.6fr_0.8fr_0.8fr] items-center gap-3 px-4 py-3">
            <span className="truncate font-medium">{row.author}</span>
            <span className="text-muted-foreground truncate">{row.text}</span>
            <span className="clip-corner-sm bg-muted w-fit px-2 py-0.5 font-mono">{row.layer}</span>
            <span
              className={cn(
                'clip-corner-sm w-fit px-2 py-0.5 font-mono',
                row.action === 'Dibatalkan' ? 'bg-muted text-muted-foreground' : 'bg-destructive/15 text-destructive',
              )}
            >
              {row.action}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FilterVisual() {
  const toggles = [
    { label: 'Blokir domain mencurigakan', on: true },
    { label: 'Blokir semua tautan', on: false },
    { label: 'Mode simulasi (hanya catat)', on: false },
  ];
  return (
    <div className={cn(PANEL, 'w-[34rem] space-y-5 p-5 text-sm')}>
      <p className="font-medium">Filter Moderasi</p>

      <div className="space-y-2">
        <p className="text-muted-foreground text-xs">Sensitivitas</p>
        <div className="clip-corner-sm bg-muted grid grid-cols-3 gap-1 p-1 text-center font-mono text-xs">
          {['Longgar', 'Normal', 'Ketat'].map((level) => (
            <span
              key={level}
              className={cn('py-1.5', level === 'Normal' ? 'bg-primary/20 text-primary font-medium' : 'text-muted-foreground')}
            >
              {level}
            </span>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-muted-foreground text-xs">Eskalasi per pelanggar</p>
        <div className="flex items-center gap-1.5 text-xs">
          {['Hapus', 'Timeout 300 dtk', 'Ban'].map((step, i) => (
            <span key={step} className="flex items-center gap-1.5">
              {i > 0 && <ArrowRight className="text-muted-foreground size-3" />}
              <span className="clip-corner-sm bg-muted border px-2 py-1 font-mono">{step}</span>
            </span>
          ))}
        </div>
      </div>

      <ul className="space-y-2.5">
        {toggles.map((toggle) => (
          <li key={toggle.label} className="flex items-center justify-between gap-3">
            <span>{toggle.label}</span>
            <span className={cn('relative inline-flex h-5 w-9 shrink-0 items-center rounded-full', toggle.on ? 'bg-primary/40 shadow-[0_0_8px_var(--primary)]' : 'bg-muted')}>
              <span className={cn('bg-foreground absolute size-3.5 rounded-full', toggle.on ? 'right-0.5' : 'left-0.5')} />
            </span>
          </li>
        ))}
      </ul>

      <div className="space-y-2">
        <p className="text-muted-foreground text-xs">Whitelist kata</p>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {['slot inventory', 'save slot', 'zeus build'].map((word) => (
            <span key={word} className="clip-corner-sm flex items-center gap-1 border px-2.5 py-1 font-mono">
              <Check className="size-3 text-emerald-500" /> {word}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

const FeaturesTabsSection = () => {
  const [activeTab, setActiveTab] = useState('sebelum-sesudah');

  const TABS_DATA = [
    {
      id: 'sebelum-sesudah',
      title: 'Chat bersih, tanpa spam',
      description: 'Penonton tetap bisa ngobrol. Yang hilang hanya iklan judol.',
      visual: <BeforeAfterVisual />,
      className:
        'self-end justify-self-end justify-end items-end flex md:mt-16 md:ps-16 mt-10 ps-10 w-full',
    },
    {
      id: 'log',
      title: 'Log lengkap dengan alasan deteksi',
      description: 'Setiap tindakan tercatat, bisa dibatalkan, dan bisa dilaporkan bila salah.',
      visual: <LogsVisual />,
      className:
        'self-end justify-self-end justify-end items-end flex md:mt-16 md:ps-16 mt-10 ps-10 w-full',
    },
    {
      id: 'filter',
      title: 'Filter yang bisa kamu atur sendiri',
      description: 'Sensitivitas, eskalasi, whitelist, dan filter tautan sesuai gaya channel-mu.',
      visual: <FilterVisual />,
      className:
        'self-end justify-self-end justify-end items-end flex md:mt-15 md:ps-15 mt-10 ps-10 w-full',
    },
  ];

  const active = TABS_DATA.find((tab) => tab.id === activeTab) ?? TABS_DATA[0]!;

  return (
    <section className="section-padding container-marketing grid max-w-screen-xl grid-cols-[minmax(0,1fr)] lg:grid-cols-2 lg:gap-18">
      {/* Kiri: teks & tab */}
      <div className="flex flex-col justify-between gap-8">
        <div className="space-y-5 text-balance lg:max-w-lg">
          <SectionTag label="Transparan" />
          <h2 className="text-4xxl leading-tight font-semibold tracking-tight md:text-5xl">
            Dirancang untuk live chat <span className="text-gradient">Indonesia</span>
          </h2>
          <p className="text-muted-foreground text-lg leading-snug">
            Tidak ada kotak hitam. Kamu bisa melihat pesan apa yang dihapus, kenapa, dan mengubah aturannya kapan saja.
          </p>
        </div>

        <div role="tablist" aria-label="Contoh fitur" className="flex flex-col gap-3">
          {TABS_DATA.map((tab, index) => {
            const selected = activeTab === tab.id;
            return (
              <div key={tab.id}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'clip-corner-sm group relative flex w-full items-start gap-4 border px-4 py-4 text-left transition-colors',
                    selected ? 'border-primary/60 bg-primary/10' : 'hover:border-primary/30 hover:bg-primary/5',
                  )}
                >
                  {/* Bilah neon di sisi kiri tab aktif */}
                  <span
                    className={cn(
                      'bg-primary absolute top-0 left-0 h-full w-0.5 shadow-[0_0_10px_var(--primary)] transition-opacity',
                      selected ? 'opacity-100' : 'opacity-0',
                    )}
                    aria-hidden="true"
                  />
                  <span className={cn('font-mono text-sm', selected ? 'text-primary' : 'text-muted-foreground')}>
                    [{String(index + 1).padStart(2, '0')}]
                  </span>
                  <span className="flex-1 space-y-1">
                    <span className={cn('block text-lg font-medium', selected ? 'text-accent-foreground' : 'text-muted-foreground')}>
                      {tab.title}
                    </span>
                    {selected ? <span className="text-muted-foreground block text-sm">{tab.description}</span> : null}
                  </span>
                  <ArrowRight className={cn('mt-1 size-4 shrink-0 transition-all', selected ? 'text-primary translate-x-0' : 'opacity-0 -translate-x-2')} />
                </button>

                {/* Ponsel: visual tampil di bawah tab aktif */}
                {selected ? (
                  <div className="relative mt-3 h-60 overflow-hidden sm:h-100 lg:hidden">
                    {/* Visual berukuran desktop, diperkecil utuh supaya tidak terjepit di layar sempit. */}
                    <motion.div
                      key={tab.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute top-0 left-0 w-[38rem] origin-top-left scale-[0.55] text-left sm:scale-90"
                    >
                      {tab.visual}
                    </motion.div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      {/* Kanan: visual dalam panel HUD (desktop) */}
      <HudPanel className="hidden h-142 lg:block" innerClassName="relative overflow-hidden">
        <div className="cyber-grid absolute inset-0 opacity-50" aria-hidden="true" />
        <div className="text-muted-foreground absolute top-4 left-5 z-10 font-mono text-[0.7rem] tracking-[0.2em] uppercase">
          Pratinjau · {active.title}
        </div>
        <AnimatePresence mode="sync">
          <motion.div
            key={active.id}
            initial={{ opacity: 0, scale: 0.97, filter: 'blur(8px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], opacity: { duration: 0.35 } }}
            className={cn(active.className, 'absolute inset-0 shrink-0 text-left')}
          >
            {active.visual}
          </motion.div>
        </AnimatePresence>
      </HudPanel>
    </section>
  );
};

export default FeaturesTabsSection;
