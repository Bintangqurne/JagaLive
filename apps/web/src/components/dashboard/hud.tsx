import { cn } from "@/lib/utils";

/**
 * Braket sudut ala HUD JagaLive: dua siku di pojok kiri atas dan kanan bawah, warna aksen tema.
 * Taruh di dalam elemen ber-`position: relative`.
 */
export function HudCorners({ className }: { className?: string }) {
  return (
    <>
      <span aria-hidden="true" className={cn("border-primary pointer-events-none absolute -top-px -left-px size-2.5 border-t-2 border-l-2", className)} />
      <span aria-hidden="true" className={cn("border-primary pointer-events-none absolute -right-px -bottom-px size-2.5 border-r-2 border-b-2", className)} />
    </>
  );
}

/** Label kecil huruf mono bergaris-depan, mis. "// CHANNEL AKTIF". */
export function HudLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("text-muted-foreground font-mono text-[10px] tracking-[0.22em] uppercase", className)}>{children}</p>;
}
