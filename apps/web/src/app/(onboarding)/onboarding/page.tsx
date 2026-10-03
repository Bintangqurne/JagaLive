import { prisma } from "@jagalive/db";
import { BOT_HANDLE, detectPolicyPreset } from "@jagalive/shared";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { OnboardingWizard, type WizardInitialState } from "@/components/onboarding/wizard";
import { requireCreator } from "@/lib/auth/dal";
import { sampleChannels, type FilterFormValues } from "@/lib/onboarding";

export const metadata: Metadata = { title: "Onboarding" };

export default async function OnboardingPage() {
  const user = await requireCreator();
  if (user.onboardingCompletedAt) redirect("/dashboard");

  const channel = await prisma.channel.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
    include: { settings: true, wordLists: true },
  });
  const options = sampleChannels(user.id, user.name);

  let filters: FilterFormValues | null = null;
  if (channel?.settings) {
    const preset = detectPolicyPreset(channel.settings.actionPolicy);
    const words = (type: "BLACKLIST" | "WHITELIST") =>
      channel.wordLists
        .filter((w) => w.type === type)
        .map((w) => w.word)
        .join("\n");
    filters = {
      sensitivity: channel.settings.sensitivity,
      policyPreset: preset === "kustom" ? "standar" : preset,
      blockAllLinks: channel.settings.blockAllLinks,
      blockSuspiciousDomains: channel.settings.blockSuspiciousDomains,
      simulationMode: channel.settings.simulationMode,
      blacklist: words("BLACKLIST"),
      whitelist: words("WHITELIST"),
    };
  }

  const initial: WizardInitialState = {
    maxStep: Math.min(user.onboardingStep, 3),
    channelOptionId: options.find((o) => o.youtubeChannelId === channel?.youtubeChannelId)?.optionId ?? null,
    filters,
    connected: channel?.connectionStatus === "CONNECTED",
  };

  return <OnboardingWizard channels={options} botHandle={BOT_HANDLE} initial={initial} />;
}
