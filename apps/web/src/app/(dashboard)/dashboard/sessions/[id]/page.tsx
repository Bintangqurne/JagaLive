import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AutoRefresh } from "@/components/dashboard/auto-refresh";
import { SpamPerMinuteChart } from "@/components/dashboard/charts";
import { PageHeader } from "@/components/dashboard/page-header";
import { SessionStatusBadge } from "@/components/dashboard/recent-sessions";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LockedCard } from "@/components/dashboard/locked-card";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { getEntitlements } from "@/lib/billing/entitlements";
import { ACTION_LABEL, END_REASON_LABEL, formatDateTime, formatDurationLong, formatNumber, LAYER_LABEL } from "@/lib/dashboard/format";
import { getSessionDetail } from "@/lib/dashboard/queries";

export const metadata: Metadata = { title: "Detail Sesi" };

export default async function SessionDetailPage({ params }: PageProps<"/dashboard/sessions/[id]">) {
  const user = await requireOnboardedCreator();
  const { id } = await params;
  const entitlements = await getEntitlements(user.id);
  const detail = await getSessionDetail(user.id, id, entitlements.retentionCutoff);
  if (!detail) notFound();

  const { session } = detail;
  const maxPattern = Math.max(1, ...detail.patterns.map((p) => p.count));
  const maxLayer = Math.max(1, ...detail.layers.map((l) => l.count));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={session.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {formatDateTime(session.startedAt)} · {formatDurationLong(session.durationSeconds)}
            <SessionStatusBadge session={session} />
            {session.isSimulated ? <Badge variant="outline">Simulasi</Badge> : <Badge variant="outline">YouTube</Badge>}
            {session.endReason ? (
              <span className="text-muted-foreground text-xs" data-testid="end-reason">
                {END_REASON_LABEL[session.endReason] ?? session.endReason}
              </span>
            ) : null}
          </span>
        }
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/sessions">
                <ArrowLeft />
                Semua sesi
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href={`/dashboard/logs?session=${session.id}`}>Lihat log sesi ini</Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard title="Pesan diperiksa" description="Semua pesan chat yang diperiksa pada sesi ini." value={formatNumber(session.messagesChecked)} changePercent={null} hint="Seluruh chat selama sesi" />
        <StatsCard title="Spam dihapus" description="Pesan yang benar-benar dihapus dan tidak dibatalkan." value={formatNumber(session.spamDeleted)} changePercent={null} hint={`dari ${formatNumber(detail.totalDetected)} pesan terdeteksi`} />
        <StatsCard title="Di-timeout / di-ban" description="Pengguna yang dijatuhi timeout dan yang di-ban pada sesi ini." value={`${session.usersTimedOut} / ${session.usersBanned}`} changePercent={null} hint="timeout / ban" />
        <StatsCard title="Laporan salah deteksi" description="Pesan yang kamu laporkan sebagai bukan spam." value={formatNumber(detail.falsePositives)} changePercent={null} hint="dilaporkan dari sesi ini" />
      </div>

      {detail.youtube ? (
        <Card data-testid="youtube-actions">
          {session.status === "ACTIVE" ? <AutoRefresh /> : null}
          <CardHeader>
            <CardTitle className="text-lg">Tindakan di YouTube</CardTitle>
            <CardDescription>
              Sesi ini dipantau worker pada siaran{" "}
              <a href={`https://youtu.be/${detail.youtube.videoId}`} target="_blank" rel="noreferrer" className="underline">
                youtu.be/{detail.youtube.videoId}
              </a>
              . {session.status === "ACTIVE" ? "Halaman ini diperbarui otomatis tiap 5 detik." : null}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-4">
              {[
                { label: "Dijalankan", value: detail.youtube.applied },
                { label: "Gagal", value: detail.youtube.failed },
                { label: "Hanya dicatat", value: detail.youtube.skipped },
                { label: "Menunggu dikirim", value: detail.youtube.pending },
              ].map((stat) => (
                <div key={stat.label}>
                  <p className="text-muted-foreground text-xs">{stat.label}</p>
                  <p className="text-lg font-semibold tabular-nums">{formatNumber(stat.value)}</p>
                </div>
              ))}
            </div>
            {detail.youtube.failures.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Akun</TableHead>
                    <TableHead>Pesan</TableHead>
                    <TableHead>Alasan gagal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {detail.youtube.failures.map((f, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-medium">{f.authorName}</TableCell>
                      <TableCell className="max-w-[260px] truncate" title={f.message}>
                        {f.message}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-xs">{f.error}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {detail.hiddenByRetention > 0 ? (
        <p className="text-muted-foreground text-xs" data-testid="retention-note">
          {formatNumber(detail.hiddenByRetention)} log sesi ini sudah melewati masa simpan {entitlements.logRetentionDays} hari paket{" "}
          {entitlements.planName} dan tidak ditampilkan.
        </p>
      ) : null}

      {!entitlements.analytics ? (
        <LockedCard
          title="Analitik sesi"
          description="Grafik spam per menit, pola terbanyak, dan pelaku teratas."
          planName={entitlements.planName}
        />
      ) : (
        <>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Spam per {detail.bucketMinutes === 1 ? "menit" : `${detail.bucketMinutes} menit`}</CardTitle>
          <CardDescription>
            Lonjakan menandakan serangan bot. {formatNumber(detail.totalDetected)} pesan terdeteksi sepanjang sesi.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {detail.totalDetected > 0 ? (
            <SpamPerMinuteChart data={detail.buckets} />
          ) : (
            <p className="text-muted-foreground py-10 text-center text-sm">Tidak ada spam terdeteksi pada sesi ini.</p>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Pola terbanyak</CardTitle>
            <CardDescription>Aturan yang paling sering mengenai spam di sesi ini.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {detail.patterns.length === 0 ? (
              <p className="text-muted-foreground text-sm">Belum ada pola.</p>
            ) : (
              detail.patterns.map((p) => (
                <div key={`${p.layer}-${p.pattern}`} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-mono text-xs" title={p.pattern}>
                      {p.pattern}
                    </span>
                    <span className="text-muted-foreground shrink-0 tabular-nums">
                      {LAYER_LABEL[p.layer]} · {p.count}
                    </span>
                  </div>
                  <div className="bg-muted h-1.5 rounded-full">
                    <div className="bg-primary h-1.5 rounded-full" style={{ width: `${(p.count / maxPattern) * 100}%` }} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Penindak & pelaku</CardTitle>
            <CardDescription>Layer deteksi yang bekerja dan akun yang paling sering melanggar.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              {detail.layers.map((l) => (
                <div key={l.layer} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>{LAYER_LABEL[l.layer]}</span>
                    <span className="text-muted-foreground tabular-nums">{l.count}</span>
                  </div>
                  <div className="bg-muted h-1.5 rounded-full">
                    <div className="bg-chart-2 h-1.5 rounded-full" style={{ width: `${(l.count / maxLayer) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
            {detail.offenders.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Akun</TableHead>
                    <TableHead className="text-right">Pelanggaran</TableHead>
                    <TableHead>Tindakan terberat</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {detail.offenders.map((o) => (
                    <TableRow key={o.authorName}>
                      <TableCell className="font-medium">{o.authorName}</TableCell>
                      <TableCell className="text-right tabular-nums">{o.count}</TableCell>
                      <TableCell>{ACTION_LABEL[o.strongest]}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : null}
          </CardContent>
        </Card>
      </div>
        </>
      )}
    </div>
  );
}
