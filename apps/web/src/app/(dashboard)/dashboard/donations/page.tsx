import { prisma } from "@jagalive/db";
import type { Metadata } from "next";

import { AlertSoundSettings } from "@/components/dashboard/alert-sound-settings";
import { DonationGoal } from "@/components/dashboard/donation-goal";
import { DonationSettings } from "@/components/dashboard/donation-settings";
import { DonationsTable, type DonationRow } from "@/components/dashboard/donations-table";
import { EnableDonations } from "@/components/dashboard/enable-donations";
import { PayoutPanel, type PayoutRow } from "@/components/dashboard/payout-panel";
import { PageHeader } from "@/components/dashboard/page-header";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import type { AlertSoundValues } from "@/lib/donations/schemas";
import { loadBalance } from "@/lib/donations/balance-server";
import { goalProgress } from "@/lib/donations/stats";
import { listGoogleVoices } from "@/lib/donations/tts";

export const metadata: Metadata = { title: "Donasi" };

export default async function DonationsPage() {
  const user = await requireOnboardedCreator();
  const page = await prisma.donationPage.findUnique({ where: { userId: user.id }, omit: { customSound: true } });
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");

  const [progress, voices] = page ? await Promise.all([goalProgress(user.id), listGoogleVoices()]) : [null, []];
  const customSoundName = page
    ? (await prisma.donationPage.findUnique({ where: { userId: user.id }, select: { customSoundName: true } }))?.customSoundName ?? null
    : null;
  const [balance, payouts] = page
    ? await Promise.all([loadBalance(user.id), prisma.payout.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 20 })])
    : [null, []];
  const donations = page
    ? await prisma.donation.findMany({ where: { recipientId: user.id }, orderBy: { createdAt: "desc" }, take: 30 })
    : [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Donasi" description="Halaman donasi untuk penonton, alert di layar live, dan riwayat donasi." />
      {page ? (
        <>
          <DonationSettings
            baseUrl={baseUrl}
            overlayToken={page.overlayToken}
            defaultValues={{
              slug: page.slug,
              displayName: page.displayName,
              bio: page.bio ?? "",
              minAmount: page.minAmount,
              isActive: page.isActive,
              ttsEnabled: page.ttsEnabled,
              ttsMinAmount: page.ttsMinAmount,
              alertMinAmount: page.alertMinAmount,
              alertDurationSec: page.alertDurationSec,
            }}
          />
          <AlertSoundSettings
            overlayToken={page.overlayToken}
            customSoundName={customSoundName}
            voices={voices}
            defaultValues={{
              alertSound: (page.alertSound as AlertSoundValues["alertSound"]) ?? "ting",
              alertSoundVolume: page.alertSoundVolume,
              ttsVoice: page.ttsVoice,
              ttsVolume: page.ttsVolume,
            }}
          />
          <DonationGoal
            baseUrl={baseUrl}
            overlayToken={page.overlayToken}
            progress={progress}
            defaultTitle={page.goalTitle ?? ""}
            defaultAmount={page.goalAmount}
          />
          {balance ? (
            <PayoutPanel
              balance={balance}
              payouts={payouts.map(
                (x): PayoutRow => ({ id: x.id, amount: x.amount, fee: x.fee, destination: x.destination, status: x.status, note: x.note, createdAt: x.createdAt.toISOString() }),
              )}
            />
          ) : null}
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
        </>
      ) : (
        <EnableDonations />
      )}
    </div>
  );
}
