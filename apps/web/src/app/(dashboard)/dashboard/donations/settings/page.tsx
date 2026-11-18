import { prisma } from "@jagalive/db";
import type { Metadata } from "next";

import { DonationSettings } from "@/components/dashboard/donation-settings";
import { EnableDonations } from "@/components/dashboard/enable-donations";
import { PageHeader } from "@/components/dashboard/page-header";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { appBaseUrl } from "@/lib/donations/summary";

export const metadata: Metadata = { title: "Halaman Donasi" };

export default async function DonationPageSettingsPage() {
  const user = await requireOnboardedCreator();
  const page = await prisma.donationPage.findUnique({ where: { userId: user.id }, omit: { customSound: true } });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Halaman Donasi" description="Tautan untuk penonton, nominal minimal, dan aturan kapan donasi tampil serta dibacakan." />
      {page ? (
        <DonationSettings
          baseUrl={appBaseUrl()}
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
      ) : (
        <EnableDonations />
      )}
    </div>
  );
}
