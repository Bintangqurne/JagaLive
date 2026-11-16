"use client";

import { formatRupiah } from "@jagalive/shared";

import { PERIOD_LABEL, type Period } from "@/lib/donations/period";

import { useOverlayStats } from "./use-overlay-stats";

/** Papan peringkat donatur teratas untuk browser source OBS. */
export function LeaderboardOverlay({ token, period }: { token: string; period: Period }) {
  const stats = useOverlayStats(token, period);
  const rows = stats?.leaderboard ?? [];
  if (!stats) return <div data-testid="leaderboard-loading" />;

  return (
    <div className="flex min-h-screen items-start p-6" data-testid="leaderboard-root">
      <div className="w-full max-w-sm rounded-2xl bg-black/55 p-4 text-white shadow-xl backdrop-blur-sm">
        <p className="text-sm font-semibold tracking-wide uppercase opacity-80">Donatur teratas · {PERIOD_LABEL[period]}</p>
        {rows.length === 0 ? (
          <p className="mt-3 text-sm opacity-70" data-testid="leaderboard-empty">Belum ada donasi.</p>
        ) : (
          <ol className="mt-3 flex flex-col gap-2" data-testid="leaderboard-list">
            {rows.map((row, index) => (
              <li key={`${row.name}-${index}`} className="flex items-center gap-3" data-testid="leaderboard-row">
                <span className="grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold" style={{ background: index === 0 ? "#FD6118" : "#0567FB" }}>{index + 1}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{row.name}</span>
                <span className="shrink-0 text-sm tabular-nums">{formatRupiah(row.total)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
