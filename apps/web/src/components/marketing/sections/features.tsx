import { ArrowRight, Check, Globe2, ShieldCheck, Smartphone, X } from 'lucide-react';

import { HudPanel, SectionTag } from '@/components/marketing/cyber';
import { cn } from '@/lib/utils';

const Chip = ({ children, tone }: { children: React.ReactNode; tone?: 'danger' }) => (
  <span
    className={cn(
      'clip-corner-sm bg-muted border px-2.5 py-1 font-mono text-xs font-medium',
      tone === 'danger' && 'text-destructive border-destructive/30',
    )}
  >
    {children}
  </span>
);

const ITEMS = [
  {
    title: 'Tahan Penyamaran',
    desc: 'Menangkap g4c0r, s.l.o.t, huruf fancy, sampai tautan [dot] com.',
    visual: (
      <div className="space-y-2 text-center font-mono text-sm">
        <div className="text-destructive/80 line-through decoration-destructive">G4C0R s.l.o.t</div>
        <div className="text-gradient text-lg font-semibold">gacor slot</div>
      </div>
    ),
  },
  {
    title: 'Eskalasi Otomatis',
    desc: 'Hapus, lalu timeout, lalu ban. Aturannya bisa kamu ubah sendiri.',
    visual: (
      <div className="flex items-center gap-1.5">
        <Chip>Hapus</Chip>
        <ArrowRight className="text-muted-foreground size-3.5" />
        <Chip>Timeout</Chip>
        <ArrowRight className="text-muted-foreground size-3.5" />
        <Chip tone="danger">Ban</Chip>
      </div>
    ),
  },
  {
    title: 'Minim Salah Hapus',
    desc: 'Whitelist kata dan user, sehingga “slot inventory” di game-mu aman.',
    visual: (
      <div className="w-full max-w-52 space-y-2 text-xs">
        <div className="clip-corner-sm bg-muted flex items-center justify-between gap-2 border px-3 py-2">
          <span className="truncate">slot inventory penuh</span>
          <Check className="size-3.5 shrink-0 text-emerald-500" />
        </div>
        <div className="clip-corner-sm bg-muted flex items-center justify-between gap-2 border px-3 py-2">
          <span className="truncate line-through">slot gacor maxwin</span>
          <X className="text-destructive size-3.5 shrink-0" />
        </div>
      </div>
    ),
  },
  {
    title: 'Mode Simulasi',
    desc: 'Uji filter tanpa menindak siapa pun. Hanya mencatat apa yang akan dihapus.',
    visual: (
      <div className="flex items-center gap-3 text-sm">
        <span className="bg-primary/30 relative inline-flex h-6 w-11 shrink-0 items-center rounded-full shadow-[0_0_10px_var(--primary)]">
          <span className="bg-foreground absolute right-1 size-4 rounded-full" />
        </span>
        <span>Hanya catat (FLAG)</span>
      </div>
    ),
  },
  {
    title: 'Log dengan Undo',
    desc: 'Lihat alasan setiap penghapusan, batalkan, atau laporkan salah deteksi.',
    visual: (
      <div className="w-full max-w-52 space-y-2 text-xs">
        {['gacor banget gamenya', 'maxwin tiap hari'].map((text, i) => (
          <div key={text} className="clip-corner-sm bg-muted flex items-center justify-between gap-2 border px-3 py-2">
            <span className="truncate">{text}</span>
            <span className={cn('shrink-0 rounded px-1.5 py-0.5', i === 0 ? 'bg-secondary' : 'text-muted-foreground')}>
              {i === 0 ? 'Undo' : 'Dihapus'}
            </span>
          </div>
        ))}
      </div>
    ),
  },
  {
    title: 'Reputasi Lintas Channel',
    desc: 'Akun yang sudah ketahuan menyebar judol di channel lain langsung dikenali.',
    visual: (
      <div className="flex flex-col items-center gap-2 text-xs">
        <Globe2 className="size-9" />
        <span className="clip-corner-sm bg-muted border px-3 py-1 font-mono">7 pelanggaran di channel lain</span>
      </div>
    ),
  },
  {
    title: 'Pantau dari HP',
    desc: 'Dashboard responsif; kreator sering memantau live dari ponsel.',
    visual: (
      <div className="flex flex-col items-center gap-2">
        <Smartphone className="size-10" />
        <div className="flex items-end gap-1">
          {[10, 18, 12, 28, 16, 8].map((h, i) => (
            <span key={i} className="bg-secondary w-2 rounded-sm" style={{ height: h }} />
          ))}
        </div>
      </div>
    ),
  },
  {
    title: 'Izin Seperlunya',
    desc: 'Hanya untuk menindak live chat. Video dan pengaturan channel tidak pernah diubah, dan izin bisa dicabut kapan saja.',
    visual: (
      <div className="flex flex-col items-center gap-2 text-xs">
        <ShieldCheck className="size-9" />
        <code className="clip-corner-sm bg-muted text-primary border px-2 py-1">youtube.force-ssl</code>
      </div>
    ),
  },
];

const Features = ({ className }: { className?: string }) => {
  return (
    <section id="fitur" className={cn('container-marketing relative scroll-mt-20 py-10 md:py-20', className)}>
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div className="max-w-3xl space-y-4">
          <SectionTag label="Fitur" />
          <h2 className="text-4xxl leading-tight font-semibold tracking-tight md:text-5xl">
            Dibuat khusus untuk pola spam judol <span className="text-gradient">Indonesia</span>
          </h2>
        </div>
        <p className="text-muted-foreground max-w-md text-lg leading-snug">
          Setiap pesan diperiksa dan setiap tindakan tercatat lengkap dengan alasannya. Cocok untuk kreator yang ingin tahu
          persis apa yang dihapus bot.
        </p>
      </div>

      <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {ITEMS.map((card, idx) => (
          <HudPanel key={card.title} className="h-full" innerClassName="flex h-full flex-col">
            <div className="relative flex h-40 items-center justify-center overflow-hidden border-b border-dashed px-4">
              <div className="cyber-grid absolute inset-0 opacity-40" aria-hidden="true" />
              <div className="relative">{card.visual}</div>
            </div>
            <div className="flex flex-1 flex-col gap-2 p-5">
              <span className="text-primary/70 font-mono text-[0.65rem] tracking-[0.2em]">
                F-{String(idx + 1).padStart(2, '0')}
              </span>
              <h3 className="text-accent-foreground text-lg font-semibold">{card.title}</h3>
              <p className="text-muted-foreground text-sm leading-snug">{card.desc}</p>
            </div>
          </HudPanel>
        ))}
      </div>
    </section>
  );
};

export default Features;
