"use client";

import * as React from "react";

import type { Period } from "@/lib/donations/period";
import type { GoalProgress, LeaderboardEntry, RecentDonation } from "@/lib/donations/stats";

export interface OverlayStats {
  goal: GoalProgress | null;
  leaderboard: LeaderboardEntry[];
  period: Period;
  /** Donasi terbaru (running text). */
  recent: RecentDonation[];
  /** Warna alert pilihan kreator. */
  color: string;
}

/** Ambil data widget dari server tiap `intervalMs`; kegagalan sesaat diabaikan (tampilan terakhir dipertahankan). */
export function useOverlayStats(token: string, period: Period | null, intervalMs = 3000): OverlayStats | null {
  const [stats, setStats] = React.useState<OverlayStats | null>(null);
  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const query = period ? `?period=${period}` : "";
        const response = await fetch(`/api/overlay/${encodeURIComponent(token)}/stats${query}`, { cache: "no-store" });
        if (response.ok && !cancelled) setStats((await response.json()) as OverlayStats);
      } catch {
        // jaringan putus sebentar
      }
    }
    void load();
    const timer = setInterval(load, intervalMs);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [token, period, intervalMs]);
  return stats;
}
