import { ArrowRight, Check, Globe2, ShieldCheck, Smartphone, X } from 'lucide-react';

import { Card, CardContent } from '@/components/marketing/ui/card';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/marketing/ui/carousel';
import { cn } from '@/lib/utils';

const Chip = ({ children, tone }: { children: React.ReactNode; tone?: 'danger' }) => (
  <span
    className={cn(
      'bg-muted rounded-md border px-2.5 py-1 text-xs font-medium',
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
        <div className="text-muted-foreground line-through">G4C0R s.l.o.t</div>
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
        <div className="bg-muted flex items-center justify-between gap-2 rounded-md border px-3 py-2">
          <span className="truncate">slot inventory penuh</span>
          <Check className="size-3.5 shrink-0 text-emerald-500" />
        </div>
        <div className="bg-muted flex items-center justify-between gap-2 rounded-md border px-3 py-2">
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
        <span className="bg-secondary relative inline-flex h-6 w-11 shrink-0 items-center rounded-full">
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
          <div key={text} className="bg-muted flex items-center justify-between gap-2 rounded-md border px-3 py-2">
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
        <span className="bg-muted rounded-full border px-3 py-1">7 pelanggaran di channel lain</span>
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
        <code className="bg-muted rounded-md border px-2 py-1">youtube.force-ssl</code>
      </div>
    ),
  },
];

const Features = ({ className }: { className?: string }) => {
  return (
    <section id="fitur" className={cn('scroll-mt-20 py-10 md:py-20', className)}>
      <Carousel>
        <div className="container-marketing flex flex-col justify-between gap-10 md:flex-row md:items-center">
          <div className="max-w-3xl space-y-3">
            <h2 className="text-4xxl leading-tight tracking-tight md:text-5xl">
              Dibuat khusus untuk pola spam judol Indonesia
            </h2>
            <p className="text-muted-foreground max-w-xl text-lg leading-snug">
              Setiap pesan diperiksa dan setiap tindakan tercatat lengkap dengan alasannya. Cocok untuk
              kreator yang ingin tahu persis apa yang dihapus bot.
            </p>
          </div>
          <div className="hidden gap-3 md:flex">
            <CarouselPrevious className="via-muted/20 border-border to-muted/50 relative top-0 left-0 translate-y-0 rounded-md bg-gradient-to-br from-transparent" />
            <CarouselNext className="via-muted/20 border-border to-muted/50 relative top-0 left-0 translate-y-0 rounded-md bg-gradient-to-br from-transparent" />
          </div>
        </div>

        <CarouselContent className="mx-auto mt-10 max-w-[3000px] cursor-grab">
          {ITEMS.map((card, idx) => (
            <CarouselItem key={idx} className="min-w-70 basis-[16%] pl-6">
              <div className="flex h-full flex-col">
                <Card className="dark:via-muted/20 dark:to-muted/50 to-background via-card from-card h-43 bg-gradient-to-br dark:from-transparent">
                  <CardContent className="flex h-full items-center justify-center">{card.visual}</CardContent>
                </Card>

                {/* Text block outside of card */}
                <h3 className="text-accent-foreground mt-3 mb-2 text-lg font-bold">{card.title}</h3>
                <p className="text-muted-foreground">{card.desc}</p>
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        <div className="container-marketing mt-10 flex justify-center gap-3 md:hidden">
          <CarouselPrevious className="dark:via-muted/20 border-border dark:to-muted/50 to-background via-card from-card relative top-0 left-0 translate-y-0 rounded-md bg-gradient-to-br dark:from-transparent" />
          <CarouselNext className="dark:via-muted/20 border-border dark:to-muted/50 to-background via-card from-card relative top-0 left-0 translate-y-0 rounded-md bg-gradient-to-br dark:from-transparent" />
        </div>
      </Carousel>
    </section>
  );
};

export default Features;
