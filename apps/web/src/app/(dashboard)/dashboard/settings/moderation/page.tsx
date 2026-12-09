import { detectPolicyPreset } from "@jagalive/shared";
import type { Metadata } from "next";
import Link from "next/link";

import { BrandSection, SettingsForm, WhitelistedUsers, WordLists } from "@/components/dashboard/moderation-settings";
import { PageHeader } from "@/components/dashboard/page-header";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { getModerationConfig } from "@/lib/dashboard/queries";

export const metadata: Metadata = { title: "Filter Moderasi" };

export default async function ModerationSettingsPage() {
  const user = await requireOnboardedCreator();
  const channel = await getModerationConfig(user.id);

  if (!channel) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Filter Moderasi" />
        <p className="text-muted-foreground text-sm">
          Belum ada channel.{" "}
          <Link href="/onboarding" className="underline underline-offset-4">
            Selesaikan onboarding
          </Link>
          .
        </p>
      </div>
    );
  }

  const s = channel.settings;
  const policy = s ? detectPolicyPreset(s.actionPolicy) : "standar";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Filter Moderasi"
        description={`Aturan untuk channel ${channel.title}. Perubahan langsung berlaku, juga di live yang sedang berjalan.`}
      />
      <SettingsForm
        defaultValues={{
          sensitivity: s?.sensitivity ?? "NORMAL",
          policyPreset: policy,
          blockAllLinks: s?.blockAllLinks ?? false,
          blockSuspiciousDomains: s?.blockSuspiciousDomains ?? true,
          simulationMode: s?.simulationMode ?? false,
          checkAuthorNames: s?.checkAuthorNames ?? true,
          floodProtection: s?.floodProtection ?? true,
          emergencyMode: s?.emergencyMode ?? false,
          brandProtection: s?.brandProtection ?? false,
          brandBlockDisparage: s?.brandBlockDisparage ?? true,
          brandBlockComparison: s?.brandBlockComparison ?? true,
        }}
      />
      <BrandSection
        enabled={s?.brandProtection ?? false}
        terms={channel.wordLists.filter((w) => w.type === "BRAND").map(({ id, word }) => ({ id, word }))}
      />
      <WordLists
        blacklist={channel.wordLists.filter((w) => w.type === "BLACKLIST").map(({ id, word }) => ({ id, word }))}
        whitelist={channel.wordLists.filter((w) => w.type === "WHITELIST").map(({ id, word }) => ({ id, word }))}
      />
      <WhitelistedUsers
        users={channel.whitelistedUsers.map(({ id, displayName, youtubeUserId }) => ({ id, displayName, youtubeUserId }))}
      />
    </div>
  );
}
