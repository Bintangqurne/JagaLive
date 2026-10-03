import { Info } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { Button } from '@/components/marketing/ui/button';
import { Input } from '@/components/marketing/ui/input';

export const metadata: Metadata = { title: 'Daftar' };

// Pendaftaran sengaja ditutup selama masih demo; form tampil sebagai gambaran alur ke depan.
export default function RegisterPage() {
  return (
    <>
      <div className="space-y-1">
        <h1 className="text-card-foreground text-xl font-semibold">Buat akun JagaLive</h1>
        <p className="text-xs">Mulai dari paket Free, naik paket kapan saja.</p>
      </div>

      <div className="mt-6 space-y-6">
        <div className="bg-secondary/20 text-accent-foreground flex items-start gap-2 rounded-md px-3 py-2 text-xs">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Pendaftaran belum dibuka karena JagaLive masih berupa demo. Gunakan akun demo di halaman masuk untuk
            mencoba semua fitur.
          </span>
        </div>

        <form className="space-y-3">
          <Input disabled placeholder="Nama lengkap" aria-label="Nama lengkap" />
          <Input disabled type="email" placeholder="Email" aria-label="Email" />
          <Button type="button" disabled className="h-10 w-full">
            Daftar (segera hadir)
          </Button>
        </form>

        <p className="text-muted-foreground text-center text-xs">
          Sudah punya akun?{' '}
          <Link href="/login" className="text-foreground underline underline-offset-4">
            Masuk
          </Link>
        </p>
      </div>
    </>
  );
}
