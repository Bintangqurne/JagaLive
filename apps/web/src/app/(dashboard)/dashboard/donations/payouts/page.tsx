import { prisma } from "@jagalive/db";
import type { Metadata } from "next";

import { EnableDonations } from "@/components/dashboard/enable-donations";
import { PageHeader } from "@/components/dashboard/page-header";
import { PayoutPanel, type PayoutRow } from "@/components/dashboard/payout-panel";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { getQuota } from "@/lib/dashboard/queries";
import { loadBalance } from "@/lib/donations/balance-server";

export const metadata: Metadata = { title: "Saldo & Penarikan" };

export default async function DonationPayoutsPage() {
  const user = await requireOnboardedCreator();
  const page = await prisma.donationPage.findUnique({ where: { userId: user.id }, select: { userId: true } });
  const header = <PageHeader title="Saldo & Penarikan" description="Saldo dari donasi setelah biaya platform, dan riwayat penarikan (simulasi)." />;
  if (!page) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <EnableDonations />
      </div>
    );
  }

  const [balance, payouts, quota] = await Promise.all([
    loadBalance(user.id),
    prisma.payout.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 20 }),
    getQuota(user.id),
  ]);

  return (
    <div className="flex flex-col gap-6">
      {header}
      <PayoutPanel
        planName={quota.planName}
        feePercent={quota.features.donationFeePercent}
        balance={balance}
        payouts={payouts.map(
          (x): PayoutRow => ({ id: x.id, amount: x.amount, fee: x.fee, destination: x.destination, status: x.status, note: x.note, createdAt: x.createdAt.toISOString() }),
        )}
      />
    </div>
  );
}
