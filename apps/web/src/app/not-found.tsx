import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { GlitchText } from "@/components/marketing/cyber";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="relative isolate flex min-h-svh flex-col items-center justify-center gap-4 overflow-hidden px-4 text-center">
      <div className="cyber-grid pointer-events-none absolute inset-0 -z-10 opacity-60" aria-hidden="true" />
      <Logo />
      <GlitchText text="404" className="text-primary font-mono text-6xl font-semibold tracking-widest md:text-7xl" />
      <h1 className="text-3xl font-semibold tracking-tight">Halaman tidak ditemukan</h1>
      <p className="text-muted-foreground max-w-sm text-sm">Alamat yang kamu tuju tidak ada atau sudah dipindahkan.</p>
      <Button asChild className="clip-corner-sm font-mono tracking-wider uppercase">
        <Link href="/">Kembali ke beranda</Link>
      </Button>
    </div>
  );
}
