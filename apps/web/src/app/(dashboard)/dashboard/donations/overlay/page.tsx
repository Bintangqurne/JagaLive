import { prisma } from "@jagalive/db";
import type { Metadata } from "next";

import { AlertAppearanceSettings, type AlertImageInfo } from "@/components/dashboard/alert-appearance-settings";
import { AlertSoundSettings } from "@/components/dashboard/alert-sound-settings";
import { DonationGoal } from "@/components/dashboard/donation-goal";
import { OverlaySettings } from "@/components/dashboard/overlay-settings";
import { EnableDonations } from "@/components/dashboard/enable-donations";
import { ObsGuide } from "@/components/dashboard/obs-guide";
import { PageHeader } from "@/components/dashboard/page-header";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { toAlertStyle, type ImageSlot } from "@/lib/donations/alert-style";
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
  const [progress, voices, media] = await Promise.all([
    goalProgress(user.id),
    listGoogleVoices(),
    prisma.alertMedia.findMany({ where: { userId: user.id }, select: { slot: true, name: true, updatedAt: true } }),
  ]);
  const imageOf = (slot: ImageSlot): AlertImageInfo | null => {
    const m = media.find((x) => x.slot === slot);
    return m ? { name: m.name, url: `/api/overlay/${encodeURIComponent(page.overlayToken)}/image/${slot}?v=${m.updatedAt.getTime()}` } : null;
  };
  const style = toAlertStyle(page);

  return (
    <div className="flex flex-col gap-6">
      {header}
      <OverlaySettings baseUrl={baseUrl} overlayToken={page.overlayToken} alertDurationSec={page.alertDurationSec} />
      <ObsGuide />
      <AlertAppearanceSettings
        images={{ default: imageOf("default"), special: imageOf("special") }}
        defaultValues={{
          alertPosition: style.position,
          alertColor: style.color,
          alertAnimation: style.animation,
          alertScale: style.scale,
          specialImageMinAmount: page.specialImageMinAmount,
        }}
      />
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
