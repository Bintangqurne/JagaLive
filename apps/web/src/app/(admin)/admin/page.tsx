import { formatRupiah } from "@jagalive/shared";
import type { Metadata } from "next";
import Link from "next/link";

import { RevenueChart } from "@/components/admin/charts";
import { AuditTable } from "@/components/admin/audit-table";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { countOpenComplaints, getBusinessOverview, getDonationOverview } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth/dal";
import { formatDate, formatNumber } from "@/lib/dashboard/format";

import { TransactionStatusBadge } from "@/components/admin/transactions-table";

export const metadata: Metadata = { title: "Ringkasan Bisnis" };

export default async function AdminOverviewPage() {
  await requireAdmin();
  const [o, donations, openComplaints] = await Promise.all([getBusinessOverview(), getDonationOverview(), countOpenComplaints()]);
  const totalPlanUsers = Math.max(1, o.planMix.reduce((n, p) => n + p.users, 0));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Ringkasan Bisnis"
        description="Pendapatan berulang, pelanggan, dan kesehatan platform JagaLive."
        actions={
          <Button asChild variant={openComplaints > 0 ? "default" : "outline"} size="sm">
            <Link href="/admin/complaints">Pengaduan{openComplaints > 0 ? ` (${openComplaints} perlu ditangani)` : ""}</Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard title="MRR" description="Pendapatan berulang bulanan: jumlah harga bulanan semua pelanggan berbayar aktif (paket tahunan dibagi 12)." value={formatRupiah(o.mrr)} changePercent={null} hint={`ARR ${formatRupiah(o.arr)}`} />
        <StatsCard title="Pelanggan berbayar" description="Pelanggan di paket berbayar dengan status aktif atau trial." value={formatNumber(o.payingCustomers)} changePercent={null} hint={`ARPU ${formatRupiah(o.arpu)}/bulan`} />
        <StatsCard title="Churn" description="Pelanggan berbayar yang batal, menunggak, atau turun ke Free dalam 30 hari terakhir, dibagi semua pelanggan berbayar (aktif + yang hilang)." value={`${o.churnRate.toLocaleString("id-ID")}%`} changePercent={null} hint="batal atau menunggak" />
        <StatsCard title="Kreator" description="Jumlah akun kreator terdaftar." value={formatNumber(o.totalCreators)} changePercent={null} hint={`+${o.newCreators30d} dalam 30 hari`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">Pendapatan per bulan</CardTitle>
            <CardDescription>6 bulan terakhir, hanya transaksi lunas. Bulan ini {formatRupiah(o.revenueThisMonth)}.</CardDescription>
          </CardHeader>
          <CardContent>
            <RevenueChart data={o.revenueByMonth} />
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Sebaran paket</CardTitle>
              <CardDescription>Pengguna per paket saat ini.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {o.planMix.map((p) => (
                <div key={p.name} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>{p.name}</span>
                    <span className="text-muted-foreground tabular-nums">{p.users}</span>
                  </div>
                  <div className="bg-muted h-1.5 rounded-full">
                    <div className="bg-primary h-1.5 rounded-full" style={{ width: `${(p.users / totalPlanUsers) * 100}%` }} />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Platform 30 hari</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-3 gap-3 text-sm">
              <div>
                <p className="text-muted-foreground text-xs">Sesi live</p>
                <p className="text-lg font-semibold tabular-nums">{formatNumber(o.platform30d.sessions)}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Pesan</p>
                <p className="text-lg font-semibold tabular-nums">{formatNumber(o.platform30d.messages)}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Spam dihapus</p>
                <p className="text-lg font-semibold tabular-nums">{formatNumber(o.platform30d.spam)}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Donasi 30 hari</CardTitle>
              <CardDescription>Donasi lunas ke kreator (simulasi, bukan pendapatan paket).</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-sm" data-testid="donation-overview">
              <div>
                <p className="text-muted-foreground text-xs">Total donasi ({formatNumber(donations.count30d)})</p>
                <p className="text-lg font-semibold tabular-nums">{formatRupiah(donations.gross30d)}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Biaya platform (3–5% per paket)</p>
                <p className="text-lg font-semibold tabular-nums">{formatRupiah(donations.fee30d)}</p>
              </div>
              <div className="col-span-2">
                <Link href="/admin/payouts" className="text-primary text-xs underline underline-offset-4">
                  {donations.pendingPayouts > 0
                    ? `${donations.pendingPayouts} penarikan menunggu (${formatRupiah(donations.pendingPayoutAmount)})`
                    : "Tidak ada penarikan menunggu"}
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {o.pendingReports > 0 ? (
        <div className="border-primary/30 bg-primary/5 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm">
          <span>
            <Badge className="mr-2">{o.pendingReports}</Badge>
            laporan salah deteksi menunggu ditinjau.
          </span>
          <Button asChild size="sm" variant="outline">
            <Link href="/admin/detection?tab=laporan">Tinjau laporan</Link>
          </Button>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Transaksi terbaru</CardTitle>
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/transactions">Semua</Link>
            </Button>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pengguna</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead className="text-right">Jumlah</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {o.recentTransactions.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell>
                      <div className="font-medium">{t.userName}</div>
                      <div className="text-muted-foreground text-xs">{t.planName}</div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(t.createdAt)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatRupiah(t.amount)}</TableCell>
                    <TableCell>
                      <TransactionStatusBadge status={t.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Aktivitas admin terbaru</CardTitle>
            <CardDescription>Semua perubahan oleh admin tercatat di log audit (halaman Status Sistem).</CardDescription>
          </CardHeader>
          <CardContent>
            <AuditTable rows={o.recentAudit} compact />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

