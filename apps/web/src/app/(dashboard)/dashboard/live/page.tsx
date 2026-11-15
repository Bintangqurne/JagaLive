import { prisma } from "@jagalive/db";
import { AlertTriangle, Play, Radio } from "lucide-react";
import type { Metadata } from "next";

import { AutoRefresh } from "@/components/dashboard/auto-refresh";
import { BotStatusCard } from "@/components/dashboard/bot-status";
import { LiveMonitor } from "@/components/live/live-monitor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { END_REASON_LABEL } from "@/lib/dashboard/format";
import { startSimulation } from "@/lib/live/actions";
import {
  advanceSession,
  buildFeedItems,
  findActiveSession,
  findActiveYoutubeSession,
  getLiveStats,
  reapStaleSessions,
  remainingQuotaForUser,
} from "@/lib/live/engine";
import { formatDuration } from "@/lib/live/types";
import { getBotStatus, youtubeFeedItems } from "@/lib/live/youtube";

export const metadata: Metadata = { title: "Live Monitor" };

const ERROR_COPY: Record<string, string> = {
  "demo-off": 'Live Simulasi hanya tersedia saat DEMO_MODE="true".',
  "no-channel": "Belum ada channel yang terhubung. Selesaikan onboarding terlebih dahulu.",
  quota: "Kuota jam live bulan ini sudah habis. Naikkan paket di halaman Billing.",
  "youtube-active": "Siaran YouTube sedang dipantau. Live Simulasi bisa dimulai setelah pemantauan selesai.",
  "simulation-active": "Hentikan Live Simulasi dulu sebelum memantau siaran YouTube.",
  "bot-unavailable": "Bot sedang offline atau siaran sudah tidak live. Pastikan worker berjalan (npm run worker), lalu coba lagi.",
};

const BACKLOG = 100;

export default async function LivePage({ searchParams }: PageProps<"/dashboard/live">) {
  const user = await requireOnboardedCreator();
  const params = await searchParams;
  const errorCode = typeof params.error === "string" ? params.error : undefined;

  await reapStaleSessions(user.id);
  const [active, youtube, bot] = await Promise.all([findActiveSession(user.id), findActiveYoutubeSession(user.id), getBotStatus(user.id)]);

  // Siaran YouTube sungguhan yang sedang dipantau worker: Live Monitor membaca chat dan vonisnya dari database.
  if (youtube) {
    const [items, stats] = await Promise.all([youtubeFeedItems(youtube.id, { last: BACKLOG }), getLiveStats(youtube.id)]);
    if (stats) {
      return (
        <div className="flex flex-col gap-4">
          <BotStatusCard status={bot} compact />
          <LiveMonitor
            mode="youtube"
            sessionId={youtube.id}
            title={youtube.title ?? "Siaran YouTube"}
            initialItems={items}
            initialStats={stats}
            lastIndex={items.at(-1)?.index ?? -1}
          />
        </div>
      );
    }
  }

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

  const [last, remaining] = await Promise.all([
    prisma.liveSession.findFirst({
      where: { status: "ENDED", channel: { userId: user.id } },
      orderBy: { endedAt: "desc" },
    }),
    remainingQuotaForUser(user.id),
  ]);
  const demoEnabled = process.env.DEMO_MODE === "true";

  return (
    <div className="flex flex-col gap-6">
      {/* Saat bot berjalan, halaman ini menyegarkan diri sehingga Live Monitor muncul begitu worker mulai memantau. */}
      {bot.online ? <AutoRefresh intervalMs={4000} /> : null}

      {errorCode && ERROR_COPY[errorCode] ? (
        <div role="alert" className="border-destructive/40 bg-destructive/10 flex items-start gap-2 rounded-xl border px-4 py-3 text-sm">
          <AlertTriangle className="text-destructive mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {ERROR_COPY[errorCode]}
        </div>
      ) : null}

      <BotStatusCard status={bot} />

      <Card className="border-dashed">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Radio />
            </EmptyMedia>
            <EmptyTitle>Belum ada live yang dipantau</EmptyTitle>
            <EmptyDescription>
              Saat kamu live di YouTube dan bot berjalan, chat langsung muncul di sini dan spam dihapus otomatis. Untuk
              mencobanya tanpa live sungguhan, mulai Live Simulasi: aliran chat palsu berisi obrolan wajar dan spam judol
              yang disamarkan, termasuk serangan bot mendadak.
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
          <CardHeader className="flex flex-row flex-wrap items-center gap-2 space-y-0 pt-4 pb-2">
            <CardTitle className="text-sm font-medium">Ringkasan sesi terakhir</CardTitle>
            <Badge variant="outline">{last.isSimulated ? "Simulasi" : "YouTube"}</Badge>
            {last.endReason ? <span className="text-muted-foreground text-xs">{END_REASON_LABEL[last.endReason] ?? last.endReason}</span> : null}
          </CardHeader>
          <CardContent className="grid gap-4 py-4 sm:grid-cols-2 lg:grid-cols-5" data-testid="last-session-summary">
            {[
              { label: "Sesi", value: last.title ?? "Sesi live" },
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
