"use client";

import { formatRupiah } from "@jagalive/shared";

import { useOverlayStats } from "./use-overlay-stats";

/** Widget target donasi (progress bar) untuk browser source OBS. Kosong bila kreator belum menetapkan target. */
export function GoalOverlay({ token }: { token: string }) {
  const stats = useOverlayStats(token, null);
  const goal = stats?.goal;
  if (!goal) return <div data-testid="goal-empty" />;

  return (
    <div className="flex min-h-screen items-end p-6" data-testid="goal-root">
      <div className="w-full max-w-xl rounded-2xl bg-black/55 p-4 text-white shadow-xl backdrop-blur-sm">
        <div className="flex items-baseline justify-between gap-4">
          <p className="truncate text-lg font-semibold" data-testid="goal-title">{goal.title}</p>
          <p className="shrink-0 text-sm tabular-nums opacity-90" data-testid="goal-percent">{goal.percent}%</p>
        </div>
        <div className="mt-2 h-5 w-full overflow-hidden rounded-full bg-white/20" role="progressbar" aria-valuenow={goal.percent} aria-valuemin={0} aria-valuemax={100}>
          <div
            className="h-full rounded-full transition-[width] duration-1000 ease-out"
            style={{ width: `${goal.percent}%`, background: "linear-gradient(90deg, #0567FB, #FD6118)" }}
            data-testid="goal-bar"
          />
        </div>
        <p className="mt-2 text-sm tabular-nums" data-testid="goal-amounts">
          {formatRupiah(goal.current)} <span className="opacity-70">dari {formatRupiah(goal.target)}</span>
        </p>
      </div>
    </div>
  );
}
