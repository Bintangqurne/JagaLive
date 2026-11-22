import { PLAN_DEFINITIONS } from '@jagalive/shared';
import { Check } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { GoogleButton } from '@/components/auth/google-button';
import { SectionTag } from '@/components/marketing/cyber';
import { getAuthState, homePathFor } from '@/lib/auth/dal';
import { googleConfig } from '@/lib/auth/google';

export const metadata: Metadata = { title: 'Daftar' };

const BENEFITS = [`Gratis ${PLAN_DEFINITIONS[0]!.liveHoursQuota} jam live per bulan (paket Free)`, 'Tanpa kartu kredit', 'Hubungkan channel YouTube-mu di langkah berikutnya'];

// Pendaftaran memakai akun Google: tanpa password baru, dan akun yang sama nanti dipakai menghubungkan channel YouTube.
export default async function RegisterPage() {
  const { user } = await getAuthState().catch(() => ({ user: null }));
  if (user) redirect(homePathFor(user));

  return (
    <>
      <div className="space-y-1">
        <SectionTag label="Daftar" className="mb-3" />
        <h1 className="text-card-foreground text-2xl font-semibold tracking-tight">Buat akun JagaLive</h1>
        <p className="text-muted-foreground text-xs">Mulai dari paket Free, naik paket kapan saja.</p>
      </div>

      <div className="mt-6 space-y-6">
        <ul className="space-y-2 text-xs">
          {BENEFITS.map((benefit) => (
            <li key={benefit} className="flex items-center gap-2">
              <span className="clip-corner-sm border-primary/50 bg-primary/10 text-primary grid size-5 shrink-0 place-items-center border">
                <Check className="size-3" aria-hidden="true" />
              </span>
              {benefit}
            </li>
          ))}
        </ul>

        <GoogleButton label="Daftar dengan Google" enabled={googleConfig() !== null} />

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
