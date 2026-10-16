"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Muat ulang data server secara berkala selama halaman terbuka (mis. sesi YouTube yang sedang dipantau worker). */
export function AutoRefresh({ intervalMs = 5000 }: { intervalMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [router, intervalMs]);
  return null;
}
