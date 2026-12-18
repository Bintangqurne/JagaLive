import { ScanSearch, ShieldCheck, Users } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { HudPanel, PageHeader } from '@/components/marketing/cyber';
import { Button } from '@/components/marketing/ui/button';
import { getAuthState } from '@/lib/auth/dal';

export const metadata: Metadata = {
  title: 'Cek Video',
  description: 'Periksa spam judi online dan komentar terkoordinasi (buzzer) di kolom komentar video YouTube mana pun. Gratis untuk pengguna JagaLive.',
};

const POINTS = [
  { icon: ShieldCheck, title: 'Spam judi online', text: 'Setiap komentar dinilai mesin deteksi JagaLive, termasuk judol yang disamarkan dengan huruf aneh, angka, atau spasi.' },
  { icon: Users, title: 'Indikasi buzzer', text: 'Kelompok komentar seragam dari banyak akun yang muncul berdekatan, dari akun baru, tanpa video, atau bernama deret angka.' },
  { icon: ScanSearch, title: 'Alasan yang jelas', text: 'Setiap temuan disertai alasan dan daftar akunnya, supaya bisa kamu periksa dan laporkan sendiri.' },
];

/**
 * Halaman info "Cek Video". Alatnya khusus pengguna yang login (/dashboard/cek, /admin/cek):
 * pengunjung yang sudah login langsung diarahkan ke sana, membawa ?v= bila ada.
 */
export default async function CekPage({ searchParams }: PageProps<'/cek'>) {
  const v = (await searchParams).v;
  const query = typeof v === 'string' && v ? `?v=${encodeURIComponent(v)}` : '';
  let user = null;
  try {
    user = (await getAuthState()).user;
  } catch {
    // Database mati: tampilkan halaman info saja.
  }
  if (user?.role === 'ADMIN') redirect(`/admin/cek${query}`);
  if (user) redirect(user.onboardingCompletedAt ? `/dashboard/cek${query}` : '/onboarding');

  return (
    <section className="section-padding container-marketing max-w-5xl space-y-12">
      <PageHeader
        tag="Cek Video"
        title="Kolom komentar video ini bersih?"
        description="Tempel link video YouTube, lalu JagaLive memeriksa komentar terbarunya: spam judi online dan komentar seragam dari banyak akun yang menandakan buzzer."
      />

      <div className="grid gap-4 md:grid-cols-3">
        {POINTS.map(({ icon: Icon, title, text }) => (
          <HudPanel key={title} innerClassName="space-y-2 p-5">
            <Icon className="text-primary size-6" aria-hidden />
            <p className="font-semibold">{title}</p>
            <p className="text-muted-foreground text-sm leading-relaxed">{text}</p>
          </HudPanel>
        ))}
      </div>

      <HudPanel innerClassName="flex flex-col items-start gap-5 p-6 md:flex-row md:items-center md:justify-between md:p-8">
        <div className="space-y-1">
          <p className="text-lg font-semibold">Masuk untuk mulai memeriksa</p>
          <p className="text-muted-foreground text-sm">Gratis untuk semua pengguna JagaLive. Komentar yang dipindai tidak disimpan.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button asChild className="clip-corner-sm font-mono tracking-wider uppercase">
            <Link href="/login" data-testid="cek-login">
              Masuk
            </Link>
          </Button>
          <Button asChild variant="outline" className="clip-corner-sm font-mono tracking-wider uppercase">
            <Link href="/register">Daftar gratis</Link>
          </Button>
        </div>
      </HudPanel>
    </section>
  );
}
