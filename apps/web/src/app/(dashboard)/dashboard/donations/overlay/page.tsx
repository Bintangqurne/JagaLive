import { prisma } from "@jagalive/db";
import type { Metadata } from "next";

import { AlertSoundSettings } from "@/components/dashboard/alert-sound-settings";
import { DonationGoal } from "@/components/dashboard/donation-goal";
import { OverlaySettings } from "@/components/dashboard/overlay-settings";
import { EnableDonations } from "@/components/dashboard/enable-donations";
import { ObsGuide } from "@/components/dashboard/obs-guide";
import { PageHeader } from "@/components/dashboard/page-header";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import type { AlertSoundValues } from "@/lib/donations/schemas";
import { goalProgress } from "@/lib/donations/stats";
import { appBaseUrl } from "@/lib/donations/summary";
import { listGoogleVoices } from "@/lib/donations/tts";

export const metadata: Metadata = { title: "Overlay & Tes OBS" };

export default async function DonationOverlayPage() {
  const user = await requireOnboardedCreator();
  const page = await prisma.donationPage.findUnique({ where: { userId: user.id }, omit: { customSound: true } });
  const header = <PageHeader title="Overlay & Tes OBS" description="Alert, suara, target donasi, dan leaderboard untuk layar live. Kirim alert uji untuk mengecek di OBS." />;
  if (!page) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <EnableDonations />
      </div>
    );
  }

  const baseUrl = appBaseUrl();
  const [progress, voices] = await Promise.all([goalProgress(user.id), listGoogleVoices()]);

  return (
    <div className="flex flex-col gap-6">
      {header}
      <OverlaySettings baseUrl={baseUrl} overlayToken={page.overlayToken} alertDurationSec={page.alertDurationSec} />
      <ObsGuide />
      <AlertSoundSettings
        overlayToken={page.overlayToken}
        customSoundName={page.customSoundName}
        voices={voices}
        defaultValues={{
          alertSound: (page.alertSound as AlertSoundValues["alertSound"]) ?? "ting",
          alertSoundVolume: page.alertSoundVolume,
          ttsVoice: page.ttsVoice,
          ttsVolume: page.ttsVolume,
        }}
      />
      <DonationGoal baseUrl={baseUrl} overlayToken={page.overlayToken} progress={progress} defaultTitle={page.goalTitle ?? ""} defaultAmount={page.goalAmount} />
    </div>
  );
}
