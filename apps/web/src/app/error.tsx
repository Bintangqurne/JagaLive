"use client";

import { GlitchText } from "@/components/marketing/cyber";
import { Button } from "@/components/ui/button";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="relative isolate flex min-h-svh flex-col items-center justify-center gap-4 overflow-hidden px-4 text-center">
      <div className="cyber-grid pointer-events-none absolute inset-0 -z-10 opacity-60" aria-hidden="true" />
      <GlitchText text="ERROR" className="text-destructive font-mono text-sm tracking-[0.3em]" />
      <h1 className="text-3xl font-semibold tracking-tight">Terjadi kesalahan</h1>
      <p className="text-muted-foreground max-w-sm text-sm">Maaf, halaman ini gagal dimuat. Coba lagi sebentar.</p>
      <Button onClick={reset} className="clip-corner-sm font-mono tracking-wider uppercase">
        Coba lagi
      </Button>
    </div>
  );
}
