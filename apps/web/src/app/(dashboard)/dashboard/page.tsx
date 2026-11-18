import { prisma } from "@jagalive/db";
import { AlertTriangle, Play, Radio } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AutoRefresh } from "@/components/dashboard/auto-refresh";
import { SpamTrendChart } from "@/components/dashboard/charts";
import { DonationLeaderboard } from "@/components/dashboard/donation-leaderboard";
import { PageHeader } from "@/components/dashboard/page-header";
import { QuotaCard } from "@/components/dashboard/quota-card";
import { RecentSessions } from "@/components/dashboard/recent-sessions";
import { percentChange, StatsCard } from "@/components/dashboard/stats-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { formatNumber } from "@/lib/dashboard/format";
import { getChannel, getOverview, getQuota } from "@/lib/dashboard/queries";
import { leaderboards } from "@/lib/donations/summary";
import { startSimulation } from "@/lib/live/actions";

export const metadata: Metadata = { title: "Ringkasan" };

const CONNECTION_BADGE = {
  CONNECTED: { label: "Bot terhubung", className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
  PENDING_MOD: { label: "Menunggu bot jadi moderator", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  ERROR: { label: "Koneksi bermasalah", className: "bg-destructive/15 text-destructive" },
} as const;

export default async function DashboardPage() {
  const user = await requireOnboardedCreator();
  const [channel, quota, overview, donationPage] = await Promise.all([
    getChannel(user.id),
    getQuota(user.id),
    getOverview(user.id),
    prisma.donationPage.findUnique({ where: { userId: user.id }, select: { userId: true } }),
  ]);
  const boards = donationPage ? await leaderboards(user.id) : null;

  const status = CONNECTION_BADGE[channel?.connectionStatus ?? "PENDING_MOD"];
  const connected = channel?.connectionStatus === "CONNECTED";
  const { current, previous } = overview;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Ringkasan"
        description={
          <span className="flex flex-wrap items-center gap-2">
            {channel?.title ?? "Belum ada channel"}
            <Badge className={status.className} data-testid="bot-status">
              {status.label}
            </Badge>
          </span>
        }
        actions={
          overview.activeSessionId ? (
            <Button asChild>
              <Link href="/dashboard/live">
                <Radio />
                Buka Live Monitor
              </Link>
            </Button>
          ) : connected ? (
            <form action={startSimulation}>
              <Button type="submit">
                <Play />
                Mulai Live Simulasi
              </Button>
            </form>
          ) : null
        }
      />

      {/* Selama live, angka ringkasan ikut bergerak tanpa memuat ulang manual. */}
      {overview.activeSessionId ? <AutoRefresh intervalMs={15_000} /> : null}

      {!connected ? (
        <div role="alert" className="border-destructive/40 bg-destructive/10 flex items-start gap-2 rounded-xl border px-4 py-3 text-sm">
          <AlertTriangle className="text-destructive mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Channel belum terhubung, jadi live tidak dipantau.{" "}
            <Link href="/dashboard/settings/channel" className="underline underline-offset-4">
              Hubungkan sekarang
            </Link>
            .
          </span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          title="Pesan diperiksa"
          description="Total pesan live chat yang diperiksa JagaLive dalam 30 hari terakhir."
          value={formatNumber(current.messages)}
          changePercent={percentChange(current.messages, previous.messages)} hint="30 hari terakhir"
        />
        <StatsCard
          title="Spam dihapus"
          description="Pesan judol yang dihapus (termasuk dari pengguna yang di-timeout atau di-ban)."
          value={formatNumber(current.spam)}
          changePercent={percentChange(current.spam, previous.spam)} hint="30 hari terakhir"
        />
        <StatsCard
          title="Pengguna di-timeout"
          description="Jumlah tindakan timeout otomatis dalam 30 hari terakhir."
          value={formatNumber(current.timeouts)}
          changePercent={percentChange(current.timeouts, previous.timeouts)} hint="30 hari terakhir"
        />
        <StatsCard
          title="Pengguna di-ban"
          description="Akun spammer yang di-ban permanen dari live chat."
          value={formatNumber(current.bans)}
          changePercent={percentChange(current.bans, previous.bans)} hint="30 hari terakhir"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">Spam dihapus per hari</CardTitle>
            <CardDescription>14 hari terakhir. {formatNumber(current.sessions)} sesi live dalam 30 hari.</CardDescription>
          </CardHeader>
          <CardContent>
            <SpamTrendChart data={overview.daily} />
          </CardContent>
        </Card>
        <QuotaCard quota={quota} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className={boards ? "lg:col-span-2" : "lg:col-span-3"}>
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="space-y-1">
              <CardTitle className="text-lg">Sesi terbaru</CardTitle>
              <CardDescription>
                {overview.pendingReports > 0
                  ? `${overview.pendingReports} laporan salah deteksi menunggu ditinjau.`
                  : "Lima sesi live terakhir di channelmu."}
              </CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/sessions">Lihat semua</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {overview.recent.length > 0 ? (
              <RecentSessions sessions={overview.recent} />
            ) : (
              <p className="text-muted-foreground py-8 text-center text-sm">
                Belum ada sesi. Mulai Live Simulasi untuk melihat JagaLive bekerja.
              </p>
            )}
          </CardContent>
        </Card>
        {boards ? <DonationLeaderboard data={boards} showLink className="h-fit" /> : null}
      </div>
    </div>
  );
}

