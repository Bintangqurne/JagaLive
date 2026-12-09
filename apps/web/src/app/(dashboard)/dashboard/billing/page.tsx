import type { Metadata } from "next";

import { BillingPanel } from "@/components/dashboard/billing-panel";
import { PageHeader } from "@/components/dashboard/page-header";
import { QuotaCard } from "@/components/dashboard/quota-card";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { midtransConfigured } from "@/lib/billing/midtrans";
import { getBillingData, getQuota } from "@/lib/dashboard/queries";

export const metadata: Metadata = { title: "Billing" };

export default async function BillingPage() {
  const user = await requireOnboardedCreator();
  const [quota, { plans, transactions }] = await Promise.all([getQuota(user.id), getBillingData(user.id)]);

  const gateway = midtransConfigured() ? "midtrans" : "simulated";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Billing"
        description={`Paket, kuota jam live, dan riwayat tagihan. ${
          gateway === "midtrans" ? "Pembayaran lewat Midtrans Sandbox (mode uji, tanpa uang sungguhan)." : "Pembayaran di sini hanya simulasi."
        }`}
      />
      <div className="max-w-md">
        <QuotaCard quota={quota} showLink={false} />
      </div>
      <BillingPanel
        plans={plans.map((p) => ({
          id: p.id,
          name: p.name,
          description: p.description,
          priceMonthly: p.priceMonthly,
          priceYearly: p.priceYearly,
          liveHoursQuota: p.liveHoursQuota,
          maxChannels: p.maxChannels,
          aiDetection: p.aiDetection,
          logRetentionDays: p.logRetentionDays,
          analytics: p.analytics,
          donationFeePercent: p.donationFeePercent,
        }))}
        currentPlanName={quota.planName}
        currentCycle={quota.cycle}
        paidUntil={quota.isPaid && quota.periodEnd && new Date(quota.periodEnd) > new Date() ? quota.periodEnd : null}
        gateway={gateway}
        transactions={transactions.map((t) => ({
          id: t.id,
          orderId: t.orderId,
          createdAt: t.createdAt.toISOString(),
          planName: t.plan.name,
          cycle: t.billingCycle,
          method: t.paymentMethod,
          amount: t.amount,
          status: t.status,
        }))}
      />
    </div>
  );
}
