import type { Metadata } from "next";

import { AutoRefresh } from "@/components/dashboard/auto-refresh";
import { ActionsPerDayChart, HoursChart } from "@/components/dashboard/charts";
import { LockedCard } from "@/components/dashboard/locked-card";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { getEntitlements } from "@/lib/billing/entitlements";
import { getAnalytics } from "@/lib/dashboard/analytics";
import { formatNumber, LAYER_LABEL } from "@/lib/dashboard/format";
import { hasActiveSession } from "@/lib/dashboard/queries";

export const metadata: Metadata = { title: "Analitik" };

export default async function AnalyticsPage() {
  const user = await requireOnboardedCreator();
  const entitlements = await getEntitlements(user.id);

  if (!entitlements.analytics) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Analitik" description="Tren spam, jam rawan serangan, dan pola terbanyak lintas sesi." />
        <LockedCard
          title="Analitik lanjutan"
          description="Grafik tren 30 hari, jam rawan, pola terbanyak, dan ekspor CSV log."
          planName={entitlements.planName}
        />
      </div>
    );
  }

  const [data, live] = await Promise.all([getAnalytics(user.id, entitlements.retentionCutoff), hasActiveSession(user.id)]);
  const maxPattern = Math.max(1, ...data.patterns.map((p) => p.count));
  const maxLayer = Math.max(1, ...data.layers.map((l) => l.count));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Analitik"
        description={`Ringkasan ${data.days} hari terakhir dari semua sesi. Log yang lebih tua dari masa simpan paket ${entitlements.planName} (${entitlements.logRetentionDays} hari) tidak ikut dihitung.${live ? " Sedang live: diperbarui otomatis tiap 30 detik." : ""}`}
      />
      {/* Agregat 30 hari berubah pelan; cukup diperbarui jarang selama live supaya tidak membebani database. */}
      {live ? <AutoRefresh intervalMs={30_000} /> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard title="Pesan terdeteksi" description="Semua pesan yang ditindak atau ditandai dalam 30 hari." value={formatNumber(data.totals.detected)} changePercent={null} hint={`di ${formatNumber(data.totals.sessions)} sesi`} />
        <StatsCard title="Benar-benar dihapus" description="Tindakan hapus/timeout/ban yang tidak dibatalkan." value={formatNumber(data.totals.removed)} changePercent={null} hint="bukan ditandai, tidak di-undo" />
        <StatsCard
          title="Jam paling rawan"
          description="Jam (WIB) dengan deteksi terbanyak."
          value={data.peakHour ? `${String(data.peakHour.hour).padStart(2, "0")}.00 WIB` : "—"}
          changePercent={null}
          hint={data.peakHour ? `${formatNumber(data.peakHour.count)} deteksi` : "belum ada data"}
        />
        <StatsCard title="Dilaporkan salah deteksi" description="Persentase deteksi yang kamu laporkan sebagai bukan spam." value={`${data.totals.reportRate.toLocaleString("id-ID")}%`} changePercent={null} hint={`${formatNumber(data.totals.reported)} laporan`} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Deteksi per hari</CardTitle>
          <CardDescription>Ditumpuk menurut tindakan. Lonjakan menandakan serangan bot.</CardDescription>
        </CardHeader>
        <CardContent>
          {data.totals.detected > 0 ? <ActionsPerDayChart data={data.daily} /> : <p className="text-muted-foreground py-10 text-center text-sm">Belum ada deteksi dalam 30 hari terakhir.</p>}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Jam rawan (WIB)</CardTitle>
            <CardDescription>Deteksi menurut jam dalam sehari, untuk menjadwalkan moderator tambahan.</CardDescription>
          </CardHeader>
          <CardContent>{data.totals.detected > 0 ? <HoursChart data={data.hours} /> : <p className="text-muted-foreground text-sm">Belum ada data.</p>}</CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Layer dan pola</CardTitle>
            <CardDescription>Lapisan deteksi yang bekerja dan aturan yang paling sering mengenai spam.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              {data.layers.map((l) => (
                <div key={l.layer} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>{LAYER_LABEL[l.layer as keyof typeof LAYER_LABEL] ?? l.layer}</span>
                    <span className="text-muted-foreground tabular-nums">{formatNumber(l.count)}</span>
                  </div>
                  <div className="bg-muted h-1.5 rounded-full">
                    <div className="bg-chart-2 h-1.5 rounded-full" style={{ width: `${(l.count / maxLayer) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="space-y-3">
              {data.patterns.map((p) => (
                <div key={`${p.layer}-${p.pattern}`} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-mono text-xs" title={p.pattern}>
                      {p.pattern}
                    </span>
                    <span className="text-muted-foreground shrink-0 tabular-nums">{formatNumber(p.count)}</span>
                  </div>
                  <div className="bg-muted h-1.5 rounded-full">
                    <div className="bg-primary h-1.5 rounded-full" style={{ width: `${(p.count / maxPattern) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
