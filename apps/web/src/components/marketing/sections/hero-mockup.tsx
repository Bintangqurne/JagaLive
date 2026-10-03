'use client';

import { Ban, ChevronDown, Radio, Timer } from 'lucide-react';

import { LogoMark } from '@/components/brand/logo';
import { MOCK_MESSAGES } from '@/components/marketing/sections/chat-data';
import { ChatRow } from '@/components/marketing/sections/chat-row';
import { useChatSimulation } from '@/components/marketing/sections/use-chat-simulation';
import { cn } from '@/lib/utils';

const TOTAL = MOCK_MESSAGES.length;

/** Tampilan "Live Monitor" yang mengisi bingkai gambar hero (menggantikan screenshot aplikasi Plasma). */
export function HeroMockup({ className }: { className?: string }) {
  const { indexes, removedUpTo, spamRemoved, checked } = useChatSimulation(7);

  const removed = indexes
    .filter((i) => i < removedUpTo && MOCK_MESSAGES[i % TOTAL]!.spam)
    .slice(-4)
    .reverse();

  return (
    <div
      className={cn('bg-card text-card-foreground w-full overflow-hidden text-left', className)}
      role="img"
      aria-label="Contoh tampilan Live Monitor JagaLive: spam judol di live chat dihapus otomatis"
    >
      {/* Bilah atas */}
      <div className="flex items-center justify-between gap-3 border-b px-4 py-3 text-sm">
        <div className="flex min-w-0 items-center gap-3">
          <LogoMark className="size-6" />
          <span className="text-muted-foreground">/</span>
          <span className="truncate">RakaPlays ID</span>
          <span className="text-muted-foreground hidden sm:inline">/</span>
          <span className="hidden items-center gap-1 truncate sm:flex">
            Mabar Mobile Legends <ChevronDown className="size-4" />
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="bg-secondary/20 text-accent-foreground flex items-center gap-1.5 rounded-md border px-3 py-1 text-xs">
            <span className="relative flex size-2">
              <span className="bg-destructive absolute inline-flex size-full animate-ping rounded-full opacity-60" />
              <span className="bg-destructive relative inline-flex size-2 rounded-full" />
            </span>
            Memantau
          </span>
        </div>
      </div>

      <div className="grid lg:grid-cols-[15rem_1fr_19rem]">
        {/* Statistik sesi */}
        <div className="grid grid-cols-2 gap-px border-b lg:grid-cols-1 lg:border-r lg:border-b-0">
          {[
            { label: 'Pesan diperiksa', value: checked.toLocaleString('id-ID') },
            { label: 'Spam dihapus', value: spamRemoved.toLocaleString('id-ID'), accent: true },
            { label: 'Di-timeout', value: String(Math.floor(spamRemoved / 4)) },
            { label: 'Di-ban', value: String(Math.floor(spamRemoved / 9)) },
          ].map((stat) => (
            <div key={stat.label} className="bg-card p-4">
              <p className="text-muted-foreground text-xs">{stat.label}</p>
              <p className={cn('mt-1 text-2xl font-medium tabular-nums', stat.accent && 'text-gradient')}>{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Feed chat */}
        <div className="min-w-0">
          <div className="text-muted-foreground flex items-center gap-2 border-b px-4 py-2.5 text-xs">
            <Radio className="size-3.5" aria-hidden="true" /> Live chat
          </div>
          <ul className="flex h-[22rem] flex-col justify-end gap-0.5 overflow-hidden p-2" aria-hidden="true">
            {indexes.map((index) => (
              <ChatRow key={index} message={MOCK_MESSAGES[index % TOTAL]!} removed={index < removedUpTo} />
            ))}
          </ul>
        </div>

        {/* Log moderasi */}
        <div className="hidden border-l lg:block">
          <div className="text-muted-foreground flex items-center justify-between border-b px-4 py-2.5 text-xs">
            <span>Log moderasi</span>
            <span>Aksi</span>
          </div>
          <ul className="divide-y" aria-hidden="true">
            {removed.length === 0 && <li className="text-muted-foreground p-4 text-xs">Belum ada tindakan.</li>}
            {removed.map((index, i) => {
              const message = MOCK_MESSAGES[index % TOTAL]!;
              const action = i % 3 === 2 ? 'Timeout' : i % 3 === 1 ? 'Hapus' : 'Hapus';
              return (
                <li key={index} className="space-y-1 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{message.author}</span>
                    <span className="bg-destructive/15 text-destructive flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5">
                      {action === 'Timeout' ? <Timer className="size-3" /> : <Ban className="size-3" />} {action}
                    </span>
                  </div>
                  <p className="text-muted-foreground line-clamp-2">{message.text}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
