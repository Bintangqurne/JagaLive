import { prisma } from "@jagalive/db";
import { AlertTriangle, Play, Radio } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AutoRefresh } from "@/components/dashboard/auto-refresh";
import { LiveMonitor } from "@/components/live/live-monitor";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { startSimulation } from "@/lib/live/actions";
import {
  advanceSession,
  buildFeedItems,
  findActiveSession,
  getLiveStats,
  reapStaleSessions,
  remainingQuotaForUser,
} from "@/lib/live/engine";
import { formatDuration } from "@/lib/live/types";

export const metadata: Metadata = { title: "Live Monitor" };

const ERROR_COPY: Record<string, string> = {
  "demo-off": 'Live Simulasi hanya tersedia saat DEMO_MODE="true".',
  "no-channel": "Belum ada channel yang terhubung. Selesaikan onboarding terlebih dahulu.",
  quota: "Kuota jam live bulan ini sudah habis. Naikkan paket di halaman Billing.",
};

const BACKLOG = 100;

export default async function LivePage({ searchParams }: PageProps<"/dashboard/live">) {
  const user = await requireOnboardedCreator();
  const params = await searchParams;
  const errorCode = typeof params.error === "string" ? params.error : undefined;

  await reapStaleSessions(user.id);
  const active = await findActiveSession(user.id);

  if (active) {
    // Proses pesan yang sudah tiba lalu muat riwayat singkat untuk tampilan awal.
    await advanceSession(active.id);
    const fresh = await prisma.liveSession.findUnique({ where: { id: active.id } });
    if (fresh && fresh.status === "ACTIVE") {
      const [items, stats] = await Promise.all([
        buildFeedItems(fresh, Math.max(0, fresh.processedUntil - BACKLOG), fresh.processedUntil),
        getLiveStats(fresh.id),
      ]);
      if (stats) {
        return (
          <LiveMonitor
            sessionId={fresh.id}
            title={fresh.title ?? "Live Simulasi"}
            initialItems={items}
            initialStats={stats}
            lastIndex={fresh.processedUntil - 1}
          />
        );
      }
    }
  }

  const [last, remaining, youtube] = await Promise.all([
    prisma.liveSession.findFirst({
      where: { isSimulated: true, status: "ENDED", channel: { userId: user.id } },
      orderBy: { endedAt: "desc" },
    }),
    remainingQuotaForUser(user.id),
    // Siaran YouTube sungguhan yang sedang dipantau worker (apps/worker).
    prisma.liveSession.findFirst({
      where: { isSimulated: false, status: "ACTIVE", channel: { userId: user.id } },
      orderBy: { startedAt: "desc" },
    }),
  ]);
  const demoEnabled = process.env.DEMO_MODE === "true";

  return (
    <div className="flex flex-col gap-6">
      {errorCode && ERROR_COPY[errorCode] ? (
        <div role="alert" className="border-destructive/40 bg-destructive/10 flex items-start gap-2 rounded-xl border px-4 py-3 text-sm">
          <AlertTriangle className="text-destructive mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {ERROR_COPY[errorCode]}
        </div>
      ) : null}

      {youtube ? (
        <Card data-testid="youtube-session">
          <AutoRefresh />
          <CardHeader className="pt-4 pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <span className="size-2 animate-pulse rounded-full bg-red-500" aria-hidden="true" />
              Worker sedang memantau siaran YouTube: {youtube.title ?? youtube.youtubeVideoId}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 py-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              {
                label: "Berjalan",
                value: formatDuration(Math.max(0, ((youtube.lastTickAt ?? youtube.startedAt).getTime() - youtube.startedAt.getTime()) / 1000)),
              },
              { label: "Pesan diperiksa", value: youtube.messagesChecked.toLocaleString("id-ID") },
              { label: "Spam dihapus", value: youtube.spamDeleted.toLocaleString("id-ID") },
              { label: "Di-timeout / di-ban", value: `${youtube.usersTimedOut} / ${youtube.usersBanned}` },
            ].map((stat) => (
              <div key={stat.label}>
                <p className="text-muted-foreground text-xs">{stat.label}</p>
                <p className="text-lg font-semibold tabular-nums">{stat.value}</p>
              </div>
            ))}
            <div className="flex items-center">
              <Button asChild size="sm" variant="outline">
                <Link href={`/dashboard/sessions/${youtube.id}`}>Lihat detail sesi</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card className="border-dashed">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Radio />
            </EmptyMedia>
            <EmptyTitle>{youtube ? "Coba juga Live Simulasi" : "Belum ada live yang dipantau"}</EmptyTitle>
            <EmptyDescription>
              Saat kamu live di YouTube, JagaLive memantau chat otomatis. Untuk mencobanya tanpa live sungguhan, mulai
              Live Simulasi: aliran chat palsu berisi obrolan wajar dan spam judol yang disamarkan, termasuk serangan bot
              mendadak.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            {demoEnabled ? (
              <form action={startSimulation}>
                <Button type="submit" size="lg" disabled={remaining !== null && remaining <= 0}>
                  <Play />
                  Mulai Live Simulasi
                </Button>
              </form>
            ) : (
              <p className="text-muted-foreground text-sm">Live Simulasi dinonaktifkan (DEMO_MODE bukan &quot;true&quot;).</p>
            )}
            <p className="text-muted-foreground text-xs">
              Sisa kuota jam live bulan ini: {remaining === null ? "tanpa batas" : formatDuration(remaining)}
            </p>
          </EmptyContent>
        </Empty>
      </Card>

      {last ? (
        <Card>
          <CardHeader className="pt-4 pb-2">
            <CardTitle className="text-sm font-medium">Ringkasan sesi simulasi terakhir</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 py-4 sm:grid-cols-2 lg:grid-cols-5" data-testid="last-session-summary">
            {[
              { label: "Sesi", value: last.title ?? "Live Simulasi" },
              {
                label: "Durasi",
                value: formatDuration(Math.max(0, ((last.endedAt ?? last.startedAt).getTime() - last.startedAt.getTime()) / 1000)),
              },
              { label: "Pesan diperiksa", value: last.messagesChecked.toLocaleString("id-ID") },
              { label: "Spam dihapus", value: last.spamDeleted.toLocaleString("id-ID") },
              { label: "Di-timeout / di-ban", value: `${last.usersTimedOut} / ${last.usersBanned}` },
            ].map((stat) => (
              <div key={stat.label}>
                <p className="text-muted-foreground text-xs">{stat.label}</p>
                <p className="text-lg font-semibold tabular-nums">{stat.value}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
