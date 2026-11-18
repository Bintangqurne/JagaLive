import { prisma } from "@jagalive/db";
import { formatRupiah } from "@jagalive/shared";
import type { Metadata } from "next";

import { AutoRefresh } from "@/components/dashboard/auto-refresh";
import { DonationLeaderboard } from "@/components/dashboard/donation-leaderboard";
import { DonationsTable, type DonationRow } from "@/components/dashboard/donations-table";
import { EnableDonations } from "@/components/dashboard/enable-donations";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatsCard } from "@/components/dashboard/stats-card";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { formatNumber } from "@/lib/dashboard/format";
import { donationSummary, leaderboards } from "@/lib/donations/summary";

export const metadata: Metadata = { title: "Donasi Masuk" };

export default async function DonationsPage() {
  const user = await requireOnboardedCreator();
  const page = await prisma.donationPage.findUnique({ where: { userId: user.id }, select: { userId: true } });
  if (!page) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Donasi" description="Terima dukungan penonton saat live, lengkap dengan alert di layar." />
        <EnableDonations />
      </div>
    );
  }

  const [summary, boards, donations] = await Promise.all([
    donationSummary(user.id),
    leaderboards(user.id),
    prisma.donation.findMany({ where: { recipientId: user.id }, orderBy: { createdAt: "desc" }, take: 30 }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Donasi Masuk" description="Donasi terbaru dan donatur teratas. Diperbarui otomatis tiap 10 detik." />
      {/* Donasi bisa masuk kapan saja selama live; data dimuat ulang selama tab terbuka. */}
      <AutoRefresh intervalMs={10_000} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard title="Hari ini" description="Total donasi lunas hari ini (WIB), tanpa alert uji." value={formatRupiah(summary.today)} changePercent={null} hint="Sejak 00.00 WIB" />
        <StatsCard title="Bulan ini" description="Total donasi lunas bulan ini (WIB), tanpa alert uji." value={formatRupiah(summary.month)} changePercent={null} hint="Sejak tanggal 1" />
        <StatsCard title="Jumlah donasi" description="Banyaknya donasi lunas bulan ini." value={formatNumber(summary.monthCount)} changePercent={null} hint="Bulan ini" />
        <StatsCard title="Donatur" description="Donatur berbeda bulan ini (menurut nama)." value={formatNumber(summary.monthSupporters)} changePercent={null} hint="Bulan ini" />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          <DonationsTable
            rows={donations.map(
              (d): DonationRow => ({
                id: d.id,
                donorName: d.donorName,
                amount: d.amount,
                message: d.message,
                messageHidden: d.messageHidden,
                nameHidden: d.nameHidden,
                moderationReason: d.moderationReason,
                status: d.status,
                isTest: d.isTest,
                createdAt: d.createdAt.toISOString(),
              }),
            )}
          />
        </div>
        <DonationLeaderboard data={boards} className="h-fit" />
      </div>
    </div>
  );
}
