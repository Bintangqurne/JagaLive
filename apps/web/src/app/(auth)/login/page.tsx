import { DEMO_ACCOUNT_KEYS, DEMO_ACCOUNTS, type DemoAccountKey } from '@jagalive/shared';
import { AlertTriangle } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { GoogleButton } from '@/components/auth/google-button';
import { Button } from '@/components/marketing/ui/button';
import { Separator } from '@/components/ui/separator';
import { loginAs } from '@/lib/auth/actions';
import { getAuthState, homePathFor } from '@/lib/auth/dal';
import { googleConfig } from '@/lib/auth/google';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Masuk' };

interface AccountStyle {
  name: string;
  role: string;
  description: string;
  /** Warna cahaya saat hover/fokus; membedakan akun tanpa perlu membaca teks. */
  glow: string;
}

const ACCOUNT_STYLE: Record<DemoAccountKey, AccountStyle> = {
  creator: {
    name: 'Raka Pratama',
    role: 'Kreator · paket Pro',
    description: 'Sudah onboarding, punya 15 sesi live dan ratusan log moderasi.',
    // Ungu bawaan desain (chart-1 Plasma)
    glow: '[--glow:oklch(0.58_0.2_285)]',
  },
  newCreator: {
    name: 'Sari Nasution',
    role: 'Kreator baru · paket Free',
    description: 'Mulai dari awal tiap kali masuk, untuk mencoba wizard onboarding.',
    // Putih di tema gelap, gelap di tema terang
    glow: '[--glow:var(--foreground)]',
  },
  admin: {
    name: 'Admin JagaLive',
    role: 'Admin',
    description: 'Panel bisnis, pengguna, paket, transaksi, dan aturan deteksi.',
    glow: '[--glow:oklch(0.64_0.24_25)]',
  },
};
const ERROR_COPY: Record<string, string> = {
  'demo-off': 'Login demo dinonaktifkan (DEMO_MODE bukan "true").',
  invalid: 'Pilihan akun tidak valid.',
  suspended: 'Akun ini disuspend oleh admin.',
  'not-seeded': 'Akun demo belum ada. Jalankan "npm run db:seed" terlebih dahulu.',
  secret:
    'SESSION_SECRET belum diisi (wajib minimal 32 karakter saat production). Isi di .env, contoh membuatnya: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'base64url\'))"',
  db: 'Database belum terhubung. Jalankan "npm run db:local" (atau isi DATABASE_URL di .env), lalu "npm run db:deploy" dan "npm run db:seed".',
  'google-config': 'Masuk dengan Google belum dikonfigurasi: isi GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET di .env.',
  'google-denied': 'Masuk dengan Google dibatalkan.',
  'google-state': 'Sesi masuk kedaluwarsa atau tidak valid. Silakan coba lagi.',
  'google-failed': 'Gagal masuk dengan Google. Coba lagi beberapa saat lagi.',
  'google-unverified': 'Email akun Google ini belum diverifikasi oleh Google.',
  'google-linked': 'Email ini sudah terhubung ke akun Google lain.',
};

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const params = await searchParams;
  const errorCode = typeof params.error === 'string' ? params.error : undefined;
  const plan = typeof params.plan === 'string' ? params.plan : undefined;
  const demoEnabled = process.env.DEMO_MODE === 'true';

  // Pengguna yang sudah masuk dialihkan; bila database mati, tampilkan petunjuk alih-alih error.
  let dbDown = false;
  let suspended = false;
  try {
    const { user, failure } = await getAuthState();
    if (user) redirect(homePathFor(user));
    suspended = failure === 'suspended';
  } catch (error) {
    // redirect() melempar error khusus Next yang harus diteruskan.
    if (error && typeof error === 'object' && 'digest' in error) throw error;
    dbDown = true;
  }

  const message = dbDown ? ERROR_COPY.db : suspended ? ERROR_COPY.suspended : errorCode ? ERROR_COPY[errorCode] : undefined;

  return (
    <>
      <div className="space-y-1">
        <h1 className="text-card-foreground text-xl font-semibold">
          Selamat datang di JagaLive
        </h1>
        <p className="text-xs">Masuk untuk mulai menjaga live chat-mu</p>
      </div>

      <div className="mt-6 space-y-6">
        {plan ? (
          <p className="bg-secondary/20 text-accent-foreground rounded-md px-3 py-2 text-xs">
            Kamu memilih paket <strong className="capitalize">{plan}</strong>. Mulai dari paket Free, lalu naik
            paket kapan saja lewat halaman Billing.
          </p>
        ) : null}

        {message ? (
          <div
            role="alert"
            className="border-destructive/40 bg-destructive/10 flex items-start gap-2 rounded-md border px-3 py-2 text-xs"
          >
            <AlertTriangle className="text-destructive mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{message}</span>
          </div>
        ) : null}

        <GoogleButton label="Masuk dengan Google" enabled={googleConfig() !== null} />

        <Separator className="bg-input" />

        {demoEnabled ? (
          <div className="space-y-3">
            <p className="text-xs">Atau coba akun demo:</p>
            {DEMO_ACCOUNT_KEYS.map((key) => {
              const style = ACCOUNT_STYLE[key];
              return (
                <form key={key} action={loginAs}>
                  <input type="hidden" name="account" value={key} />
                  <Button
                    type="submit"
                    variant="muted"
                    className={cn(
                      'group relative h-auto w-full items-start justify-start overflow-hidden border border-transparent px-4 py-3 text-left whitespace-normal transition-[box-shadow,border-color] duration-200',
                      'hover:border-(--glow) hover:shadow-[0_0_0_1px_var(--glow),0_0_20px_-2px_var(--glow)]',
                      'focus-visible:border-(--glow) focus-visible:shadow-[0_0_0_1px_var(--glow),0_0_20px_-2px_var(--glow)]',
                      style.glow,
                    )}
                  >
                    {/* Foto muncul dari kiri lewat clip-path saat hover/fokus; teks bergeser ke kanan memberi ruang. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`https://i.pravatar.cc/120?u=${encodeURIComponent(DEMO_ACCOUNTS[key].email)}`}
                      alt=""
                      className="pointer-events-none absolute top-3 left-3 size-10 rounded-lg object-cover transition-[clip-path] duration-300 ease-out [clip-path:inset(0_100%_0_0)] group-hover:[clip-path:inset(0)] group-focus-visible:[clip-path:inset(0)] motion-reduce:transition-none"
                    />
                    <span className="flex flex-col gap-0.5 transition-transform duration-300 ease-out group-hover:translate-x-12 group-focus-visible:translate-x-12 motion-reduce:transition-none">
                      <span className="text-sm font-semibold">{style.name}</span>
                      <span className="text-muted-foreground text-xs">{style.role}</span>
                      <span className="text-muted-foreground text-xs">{style.description}</span>
                    </span>
                  </Button>
                </form>
              );
            })}
          </div>
        ) : (
          <p className="text-muted-foreground text-xs">Login demo sedang dinonaktifkan.</p>
        )}

        <p className="text-muted-foreground text-center text-xs">
          Belum punya akun?{' '}
          <Link href="/register" className="text-foreground underline underline-offset-4">
            Daftar
          </Link>
        </p>
      </div>
    </>
  );
}
