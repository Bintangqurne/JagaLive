"use client";

import { formatRupiah } from "@jagalive/shared";

import { PERIOD_LABEL, type Period } from "@/lib/donations/period";

import { useOverlayStats } from "./use-overlay-stats";

/** Kecepatan gulir (piksel per detik, kira-kira); durasi animasi dihitung dari panjang teks. */
const SPEED_PX = 70;
const AVG_CHAR_PX = 11;

/** Running text donasi terbaru + donatur teratas untuk browser source OBS (bagian bawah layar). */
export function TickerOverlay({ token, period }: { token: string; period: Period }) {
  const stats = useOverlayStats(token, period, 5000);
  if (!stats) return <div data-testid="ticker-loading" />;

  const items: string[] = stats.recent.map((d) => `${d.name} ${formatRupiah(d.amount)}${d.message ? ` — “${d.message}”` : ""}`);
  const top = stats.leaderboard[0];
  if (top) items.push(`🏆 Donatur teratas ${PERIOD_LABEL[period].toLowerCase()}: ${top.name} (${formatRupiah(top.total)})`);
  if (stats.goal) items.push(`🎯 ${stats.goal.title}: ${formatRupiah(stats.goal.current)} / ${formatRupiah(stats.goal.target)} (${stats.goal.percent}%)`);
  const text = items.length > 0 ? items.join("   •   ") : "Belum ada donasi. Dukung lewat tautan di deskripsi!";
  const seconds = Math.max(12, Math.round((text.length * AVG_CHAR_PX) / SPEED_PX));

  return (
    <div className="flex min-h-screen items-end" data-testid="ticker-root">
      <style>{`@keyframes jagalive-ticker { from { transform: translateX(0); } to { transform: translateX(-50%); } }`}</style>
      <div className="flex w-full items-center overflow-hidden text-white shadow-xl" style={{ background: stats.color }}>
        <span className="z-10 shrink-0 bg-black/30 px-4 py-2.5 text-sm font-bold tracking-wide uppercase">Donasi</span>
        <div className="min-w-0 flex-1 overflow-hidden py-2.5">
          {/* Teks digandakan supaya putaran tanpa jeda: geser 50% = tepat satu salinan. */}
          <div
            key={text}
            className="flex w-max text-lg font-medium whitespace-nowrap"
            style={{ animation: `jagalive-ticker ${seconds}s linear infinite` }}
            data-testid="ticker-text"
          >
            <span className="pr-16">{text}</span>
            <span className="pr-16" aria-hidden="true">
              {text}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
