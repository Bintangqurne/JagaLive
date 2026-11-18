"use client";

import { formatRupiah } from "@jagalive/shared";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PERIOD_LABEL, PERIODS, type Period } from "@/lib/donations/period";
import type { LeaderboardEntry } from "@/lib/donations/stats";
import { cn } from "@/lib/utils";

interface DonationLeaderboardProps {
  data: Record<Period, LeaderboardEntry[]>;
  /** Tampilkan tombol ke halaman Donasi (dipakai di Ringkasan). */
  showLink?: boolean;
  className?: string;
}

/** Donatur teratas per periode; data semua periode dikirim server, jadi pindah tab tanpa memuat ulang. */
export function DonationLeaderboard({ data, showLink, className }: DonationLeaderboardProps) {
  const [period, setPeriod] = React.useState<Period>("month");
  const rows = data[period];
  const top = rows[0]?.total ?? 0;

  return (
    <Card className={className} data-testid="donation-leaderboard">
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div className="space-y-1">
          <CardTitle className="text-lg">Leaderboard donasi</CardTitle>
          <CardDescription>Donatur teratas. Alert uji tidak dihitung.</CardDescription>
        </div>
        {showLink ? (
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/donations">Lihat donasi</Link>
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Tabs value={period} onValueChange={(v) => setPeriod(v as Period)}>
          <TabsList className="w-full">
            {PERIODS.map((p) => (
              <TabsTrigger key={p} value={p} className="flex-1" data-testid={`leaderboard-tab-${p}`}>
                {PERIOD_LABEL[p]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {rows.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-sm" data-testid="leaderboard-empty">
            Belum ada donasi pada periode ini.
          </p>
        ) : (
          <ol className="flex flex-col gap-3" data-testid="leaderboard-list">
            {rows.map((row, index) => (
              <li key={`${row.name}-${index}`} className="flex flex-col gap-1.5">
                <div className="flex items-center gap-3 text-sm">
                  <span
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold",
                      index === 0 ? "bg-[#FD6118] text-white" : "bg-primary/10 text-primary",
                    )}
                  >
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">{row.name}</span>
                  <span className="shrink-0 tabular-nums">{formatRupiah(row.total)}</span>
                </div>
                <div className="bg-muted ml-9 h-1.5 overflow-hidden rounded-full">
                  <div className="bg-primary h-full rounded-full" style={{ width: `${top > 0 ? Math.max(4, (row.total / top) * 100) : 0}%` }} />
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
