import { ArrowLeft, Quote } from "lucide-react";
import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { GlitchText, HudPanel } from "@/components/marketing/cyber";
import { MarketingSurface } from "@/components/marketing/surface";

export const metadata = { robots: { index: false, follow: true } };

interface AuthLayoutProps {
  children: React.ReactNode;
}

// Halaman masuk/daftar: panel HUD dua kolom (janji produk di kiri, form di kanan) dengan gaya cyberpunk landing page.
export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <MarketingSurface>
      <section className="section-padding relative isolate grid min-h-screen place-items-center">
        <div
          className="cyber-grid pointer-events-none absolute inset-0 -z-10 opacity-60"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              "radial-gradient(35% 40% at 20% 30%, color-mix(in oklab, var(--chart-1) 22%, transparent), transparent 70%), radial-gradient(25% 30% at 85% 75%, color-mix(in oklab, var(--chart-2) 14%, transparent), transparent 70%)",
          }}
          aria-hidden="true"
        />
        <div className="container-marketing w-full max-w-3xl">
          <Link
            href="/"
            className="text-muted-foreground hover:text-primary mb-4 inline-flex items-center gap-1.5 font-mono text-xs tracking-wider uppercase transition-colors"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Kembali ke beranda
          </Link>
          <HudPanel
            className="shadow-[0_0_30px_color-mix(in_oklab,var(--chart-1)_20%,transparent)]"
            innerClassName="grid min-h-118 grid-cols-1 overflow-hidden md:grid-cols-2"
          >
            {/* Kiri: janji produk */}
            <div className="border-border/60 relative isolate flex min-h-72 flex-col justify-between gap-8 overflow-hidden border-b p-8 md:border-r md:border-b-0">
              <div
                className="cyber-grid absolute inset-0 -z-10 opacity-70"
                aria-hidden="true"
              />
              <div
                className="absolute inset-0 -z-10"
                style={{
                  background:
                    "radial-gradient(80% 60% at 100% 0%, color-mix(in oklab, var(--chart-1) 30%, transparent), transparent 70%)",
                }}
                aria-hidden="true"
              />
              <div
                className="cyber-scanline pointer-events-none absolute inset-x-0 top-0 opacity-50"
                aria-hidden="true"
              />
              <Logo />

              <div className="space-y-4">
                <Quote
                  className="text-primary size-10 rotate-180 opacity-30 md:size-12"
                  aria-hidden="true"
                />
                <blockquote className="text-lg font-medium">
                  Kami{" "}
                  <GlitchText text="tidak pernah" className="text-primary" />{" "}
                  mengubah video atau pengaturan channel kamu.
                </blockquote>
                <p className="text-muted-foreground text-xs">
                  Masuk hanya memakai nama dan email Google-mu. Izin moderasi
                  live chat diminta terpisah saat kamu menghubungkan channel,
                  dan bisa dicabut kapan saja.
                </p>
                <p className="text-primary flex items-center gap-2 font-mono text-[0.65rem] tracking-[0.2em] uppercase">
                  <span
                    className="bg-primary size-1.5 animate-pulse rounded-full"
                    aria-hidden="true"
                  />
                  Koneksi aman · OAuth Google
                </p>
              </div>
            </div>

            {/* Kanan: isi halaman */}
            <div className="relative flex flex-col justify-center px-6 py-8 md:p-10 md:py-15">
              {children}
            </div>
          </HudPanel>

          {/* Syarat dan privasi */}
          <div className="text-muted-foreground mx-auto mt-8 max-w-md text-center text-xs">
            Dengan melanjutkan, kamu menyetujui{" "}
            <Link
              href="/terms"
              className="hover:text-primary underline underline-offset-4"
            >
              Syarat &amp; Ketentuan
            </Link>{" "}
            dan{" "}
            <Link
              href="/privacy"
              className="hover:text-primary underline underline-offset-4"
            >
              Kebijakan Privasi
            </Link>{" "}
            JagaLive.
          </div>
        </div>
      </section>
    </MarketingSurface>
  );
}
