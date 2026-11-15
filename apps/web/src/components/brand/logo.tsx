import Link from "next/link";

import { PRODUCT_NAME } from "@jagalive/shared";
import { cn } from "@/lib/utils";

/**
 * Logo resmi JagaLive (vektor, latar transparan) di public/brand/. Versi PNG resolusi tinggi untuk keperluan di luar
 * web: jagalive-logo-3200.png dan jagalive-mark-1024.png.
 */

/** Tanda merek: perisai biru dengan huruf "J". */
export function LogoMark({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- SVG statis kecil; tidak perlu optimasi gambar
    <img src="/brand/jagalive-mark.svg" alt="" aria-hidden="true" className={cn("size-7 shrink-0 object-contain", className)} />
  );
}

interface LogoProps {
  className?: string;
  /** Kelas untuk gambar logo (mis. tinggi). */
  iconClassName?: string;
  href?: string;
  noLink?: boolean;
}

/** Logo lengkap: perisai + tulisan "JAGALive". */
export function Logo({ className, iconClassName, href = "/", noLink = false }: LogoProps) {
  const Element = noLink ? "div" : Link;
  return (
    <Element href={href} className={cn("flex items-center", className)} aria-label={PRODUCT_NAME}>
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG statis; tinggi diatur kelas */}
      <img src="/brand/jagalive-logo.svg" alt={PRODUCT_NAME} className={cn("h-8 w-auto", iconClassName)} />
    </Element>
  );
}
