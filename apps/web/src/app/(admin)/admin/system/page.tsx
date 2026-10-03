import { Info } from "lucide-react";
import type { Metadata } from "next";

import { AuditTable } from "@/components/admin/audit-table";
import { TrafficChart } from "@/components/admin/charts";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuditLogs } from "@/lib/admin/queries";
import { SERVICES, SYSTEM_EVENTS, SYSTEM_METRICS, trafficSeries } from "@/lib/admin/system-demo";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Status Sistem" };

export default async function AdminSystemPage() {
  await requireAdmin();
  const audit = await getAuditLogs(100);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Status Sistem" description="Kesehatan layanan dan jejak audit aktivitas admin." />

      <div className="bg-muted/50 text-muted-foreground flex items-start gap-2 rounded-xl border px-4 py-3 text-sm" data-testid="system-dummy-note">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>Metrik dan status layanan di bawah ini adalah data contoh. Pemantauan infrastruktur sungguhan belum tersedia di versi demo. Log audit di bagian bawah adalah data asli.</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {SYSTEM_METRICS.map((m) => (
          <StatsCard key={m.label} title={m.label} description="Data contoh." value={m.value} changePercent={null} hint="contoh" />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">Lalu lintas 24 jam</CardTitle>
            <CardDescription>Permintaan per jam. Puncaknya malam hari saat kreator live.</CardDescription>
          </CardHeader>
          <CardContent>
            <TrafficChart data={trafficSeries()} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Layanan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {SERVICES.map((s) => (
              <div key={s.name} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{s.name}</p>
                  <p className="text-muted-foreground truncate text-xs">{s.description}</p>
                </div>
                {s.status === "operational" ? (
                  <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">Normal · {s.uptime}</Badge>
                ) : (
                  <Badge className="bg-amber-500/15 text-amber-600 dark:text-amber-400">Belum aktif</Badge>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Kejadian terbaru</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3">
            {SYSTEM_EVENTS.map((e) => (
              <li key={e.at} className="flex flex-col gap-0.5 text-sm sm:flex-row sm:gap-4">
                <span className="text-muted-foreground w-36 shrink-0">{e.at}</span>
                <span>{e.text}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Log audit admin</CardTitle>
          <CardDescription>{audit.length} aktivitas terakhir. Setiap perubahan oleh admin tercatat di sini.</CardDescription>
        </CardHeader>
        <CardContent>
          <AuditTable rows={audit} />
        </CardContent>
      </Card>
    </div>
  );
}

