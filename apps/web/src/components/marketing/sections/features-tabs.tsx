'use client';

import { ArrowRight, Check } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';

import { MOCK_MESSAGES } from '@/components/marketing/sections/chat-data';
import { StaticChat } from '@/components/marketing/sections/chat-row';
import { Card, CardContent } from '@/components/marketing/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/marketing/ui/tabs';
import { cn } from '@/lib/utils';

/* ---------- Visual untuk tiap tab (menggantikan screenshot aplikasi Plasma) ---------- */

const PANEL = 'bg-card max-w-full overflow-hidden rounded-tl-xl border-t border-l shadow-2xl';

function BeforeAfterVisual() {
  const messages = MOCK_MESSAGES.slice(0, 6);
  return (
    <div className={cn(PANEL, 'grid w-[38rem] grid-cols-2 divide-x')}>
      <div>
        <p className="text-destructive border-b px-4 py-3 text-xs font-medium">Tanpa JagaLive</p>
        <StaticChat messages={messages} removeSpam={false} />
      </div>
      <div>
        <p className="border-b px-4 py-3 text-xs font-medium text-emerald-500">Dengan JagaLive</p>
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
            <span className="bg-muted w-fit rounded-md px-2 py-0.5">{row.layer}</span>
            <span
              className={cn(
                'w-fit rounded-md px-2 py-0.5',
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
        <div className="bg-muted grid grid-cols-3 gap-1 rounded-lg p-1 text-center text-xs">
          {['Longgar', 'Normal', 'Ketat'].map((level) => (
            <span
              key={level}
              className={cn('rounded-md py-1.5', level === 'Normal' ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground')}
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
              <span className="bg-muted rounded-md border px-2 py-1">{step}</span>
            </span>
          ))}
        </div>
      </div>

      <ul className="space-y-2.5">
        {toggles.map((toggle) => (
          <li key={toggle.label} className="flex items-center justify-between gap-3">
            <span>{toggle.label}</span>
            <span className={cn('relative inline-flex h-5 w-9 shrink-0 items-center rounded-full', toggle.on ? 'bg-secondary' : 'bg-muted')}>
              <span className={cn('bg-foreground absolute size-3.5 rounded-full', toggle.on ? 'right-0.5' : 'left-0.5')} />
            </span>
          </li>
        ))}
      </ul>

      <div className="space-y-2">
        <p className="text-muted-foreground text-xs">Whitelist kata</p>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {['slot inventory', 'save slot', 'zeus build'].map((word) => (
            <span key={word} className="flex items-center gap-1 rounded-full border px-2.5 py-1">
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

  return (
    <section className="section-padding container-marketing grid max-w-screen-xl grid-cols-[minmax(0,1fr)] lg:grid-cols-2 lg:gap-18">
      {/* Left: Text & Tabs */}
      <div className="flex flex-col justify-between gap-3">
        <div className="space-y-6 text-balance lg:max-w-lg">
          <h2 className="text-4xxl leading-tight tracking-tight md:text-5xl">
            Dirancang <br className="hidden lg:block" />
            untuk live chat <br className="hidden lg:block" />
            Indonesia
          </h2>
          <span className="text-xl leading-7 font-bold">
            Transparan dan bisa dikendalikan
          </span>
          <p className="text-muted-foreground mt-3 text-lg leading-snug">
            Tidak ada kotak hitam. Kamu bisa melihat pesan apa yang dihapus,
            kenapa, dan mengubah aturannya kapan saja.
          </p>
        </div>
        {/* Tabs Section */}
        <div className="">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="relative h-auto w-full flex-col bg-transparent p-0">
              {TABS_DATA.map((tab) => (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  className={cn(
                    '!border-border relative w-full cursor-pointer flex-col items-start rounded-none border-0 border-b !bg-transparent px-0 py-6 whitespace-normal transition-all hover:opacity-80',
                    activeTab === tab.id && 'pb-4',
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={cn(
                        'text-muted-foreground text-left text-lg transition-colors',
                        activeTab === tab.id && 'text-accent-foreground',
                      )}
                    >
                      {tab.title}
                    </span>
                    <AnimatePresence>
                      {activeTab === tab.id && (
                        <motion.div
                          key="arrow"
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -8 }}
                          transition={{
                            duration: 0.3,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                        >
                          <ArrowRight className="size-5" />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Animated underline */}
                  <AnimatePresence>
                    {activeTab === tab.id && (
                      <motion.div
                        key="underline"
                        initial={{ opacity: 0, scaleX: 0 }}
                        whileInView={{ opacity: 1, scaleX: 1 }}
                        exit={{ opacity: 0, scaleX: 0 }}
                        transition={{
                          duration: 0.4,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        viewport={{ once: true, amount: 1 }}
                        className="from-chart-1 via-chart-2 to-chart-3 absolute bottom-0 left-0 h-0.5 w-1/2 origin-left translate-y-1/2 rounded-full bg-gradient-to-r"
                      />
                    )}
                  </AnimatePresence>

                  {/* Mobile card - only show under active tab */}
                  {activeTab === tab.id && (
                    <Card className="to-muted/30 via-muted/20 mt-3 h-96 w-full overflow-hidden rounded-sm bg-gradient-to-t from-transparent p-0 sm:h-132 lg:hidden">
                      <CardContent
                        className={cn('relative flex h-full w-full p-0')}
                      >
                        <motion.div
                          key={tab.id}
                          initial={{ opacity: 0, scale: 0.97 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          transition={{
                            duration: 0.5,
                            ease: [0.22, 1, 0.36, 1],
                            opacity: { duration: 0.35 },
                            scale: { duration: 0.5 },
                          }}
                          className={cn(tab.className, 'shrink-0')}
                        >
                          <motion.div
                            initial={{ filter: 'blur(8px)' }}
                            animate={{ filter: 'blur(0px)' }}
                            transition={{ duration: 0.4, delay: 0.1 }}
                            className="text-left"
                          >
                            {tab.visual}
                          </motion.div>
                        </motion.div>
                      </CardContent>
                    </Card>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      </div>

      {/* Right: Visual on Gradient - Desktop Only */}
      <Card className="to-muted/30 via-muted/20 hidden h-142 flex-1 overflow-hidden rounded-xl bg-gradient-to-t from-transparent p-0 lg:flex lg:max-xl:justify-end">
        <CardContent className="relative h-full w-full p-0">
          <AnimatePresence mode="sync">
            {TABS_DATA.filter((tab) => tab.id === activeTab).map((tab) => (
              <motion.div
                key={tab.id}
                initial={{ opacity: 0, scale: 0.97, filter: 'blur(8px)' }}
                animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{
                  duration: 0.5,
                  ease: [0.22, 1, 0.36, 1],
                  opacity: { duration: 0.35 },
                  scale: { duration: 0.5 },
                }}
                className={cn(tab.className, 'shrink-0 text-left')}
              >
                {tab.visual}
              </motion.div>
            ))}
          </AnimatePresence>
        </CardContent>
      </Card>
    </section>
  );
};

export default FeaturesTabsSection;
