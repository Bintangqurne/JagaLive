'use client';

import { AlertTriangle, Link2, ScanSearch, ShieldCheck, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { HudPanel, SectionTag } from '@/components/marketing/cyber';
import { Button } from '@/components/marketing/ui/button';
import { parseYouTubeVideoId } from '@/lib/scan/youtube-url';

const POINTS = [
  { icon: ShieldCheck, title: 'Spam judol', text: 'Komentar promosi judi online, termasuk yang disamarkan dengan huruf aneh atau angka.' },
  { icon: Users, title: 'Indikasi buzzer', text: 'Komentar seragam dari banyak akun yang muncul berdekatan, dari akun baru atau tanpa video.' },
];

/** Section landing untuk fitur publik "Cek Video": tempel link, lanjut ke /cek yang langsung memindai. */
export default function ScanTeaser() {
  const router = useRouter();
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  return (
    <section id="cek-video" className="container-marketing section-padding scroll-mt-20">
      <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="space-y-5">
          <SectionTag label="Gratis untuk pengguna JagaLive" />
          <h2 className="text-4xxl leading-tight font-semibold tracking-tight text-balance md:text-5xl">
            Cek kolom komentar <span className="text-gradient">video YouTube mana pun</span>
          </h2>
          <p className="text-muted-foreground leading-snug md:text-lg">
            Bukan cuma untuk live chat-mu sendiri. Setelah masuk, tempel link video YouTube mana pun untuk melihat apakah
            kolom komentarnya disusupi spam judol atau komentar terkoordinasi.
          </p>
          <ul className="space-y-3">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <Icon className="text-primary mt-0.5 size-5 shrink-0" aria-hidden />
                <p>
                  <span className="font-medium">{title}</span>
                  <span className="text-muted-foreground"> · {text}</span>
                </p>
              </li>
            ))}
          </ul>
        </div>

        <HudPanel innerClassName="space-y-4 p-5 md:p-8">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const id = parseYouTubeVideoId(url);
              if (!id) {
                setError('Link tidak dikenali. Contoh: https://www.youtube.com/watch?v=… atau youtu.be/…');
                return;
              }
              router.push(`/cek?v=${id}`);
            }}
          >
            <label htmlFor="teaser-scan-url" className="text-primary font-mono text-xs tracking-[0.2em] uppercase">
              &gt; Link video YouTube
            </label>
            <div className="relative">
              <Link2 className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
              <input
                id="teaser-scan-url"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setError(null);
                }}
                inputMode="url"
                autoComplete="off"
                placeholder="https://www.youtube.com/watch?v=…"
                className="clip-corner-sm border-primary/30 placeholder:text-muted-foreground focus-visible:border-primary h-12 w-full border bg-transparent pr-3 pl-9 font-mono text-base outline-none"
              />
            </div>
            {error ? (
              <p role="alert" className="text-destructive flex items-start gap-2 text-sm">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                {error}
              </p>
            ) : null}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button type="submit" size="sm" disabled={!url.trim()} className="clip-corner-sm h-12 px-6 font-mono text-sm tracking-wider uppercase">
                <ScanSearch /> Periksa video
              </Button>
              <Link href="/cek" className="text-primary font-mono text-xs tracking-wider uppercase underline-offset-4 hover:underline sm:ml-2">
                Masuk untuk memeriksa →
              </Link>
            </div>
          </form>
        </HudPanel>
      </div>
    </section>
  );
}
