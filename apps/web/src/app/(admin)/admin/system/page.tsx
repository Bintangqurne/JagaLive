import type { Metadata } from "next";

import { AuditTable } from "@/components/admin/audit-table";
import { DetectionsChart } from "@/components/admin/charts";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuditLogs } from "@/lib/admin/queries";
import { getSystemOverview, type ServiceState } from "@/lib/admin/system";
import { requireAdmin } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/dashboard/format";

export const metadata: Metadata = { title: "Status Sistem" };

const STATE_BADGE: Record<ServiceState, { label: string; className: string }> = {
  ok: { label: "Normal", className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
  off: { label: "Tidak dipakai", className: "bg-secondary text-secondary-foreground" },
  down: { label: "Mati", className: "bg-destructive/15 text-destructive" },
};

export default async function AdminSystemPage() {
  await requireAdmin();
  const [system, audit] = await Promise.all([getSystemOverview(), getAuditLogs(100)]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Status Sistem" description="Kesehatan layanan saat halaman dibuka dan jejak audit aktivitas admin." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {system.metrics.map((m) => (
          <StatsCard key={m.label} title={m.label} description={m.description} value={m.value} changePercent={null} hint={m.hint} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">Spam terdeteksi 24 jam</CardTitle>
            <CardDescription>Jumlah pesan yang ditindak per jam (WIB) di semua channel.</CardDescription>
          </CardHeader>
          <CardContent>
            <DetectionsChart data={system.hourly} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Layanan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3" data-testid="services">
            {system.services.map((s) => (
              <div key={s.name} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{s.name}</p>
                  <p className="text-muted-foreground truncate text-xs" title={`${s.description} · ${s.detail}`}>
                    {s.description} · {s.detail}
                  </p>
                </div>
                <Badge className={STATE_BADGE[s.state].className}>{STATE_BADGE[s.state].label}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Sesi terakhir</CardTitle>
        </CardHeader>
        <CardContent>
          {system.events.length === 0 ? (
            <p className="text-muted-foreground text-sm">Belum ada sesi.</p>
          ) : (
            <ul className="space-y-3">
              {system.events.map((e) => (
                <li key={`${e.at}${e.text}`} className="flex flex-col gap-0.5 text-sm sm:flex-row sm:gap-4">
                  <span className="text-muted-foreground w-48 shrink-0">{formatDateTime(e.at)}</span>
                  <span>{e.text}</span>
                </li>
              ))}
            </ul>
          )}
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
