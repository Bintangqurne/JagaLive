"use client";

import { Button } from "@/components/ui/button";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">Terjadi kesalahan</h1>
      <p className="text-muted-foreground max-w-sm text-sm">Maaf, halaman ini gagal dimuat. Coba lagi sebentar.</p>
      <Button onClick={reset}>Coba lagi</Button>
    </div>
  );
}
