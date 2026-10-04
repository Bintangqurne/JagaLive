import type { Metadata } from "next";
import Link from "next/link";

import { ChannelPanel } from "@/components/dashboard/channel-panel";
import { PageHeader } from "@/components/dashboard/page-header";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { getEntitlements } from "@/lib/billing/entitlements";
import { getChannel } from "@/lib/dashboard/queries";

export const metadata: Metadata = { title: "Channel & Bot" };

export default async function ChannelPage() {
  const user = await requireOnboardedCreator();
  const [channel, entitlements] = await Promise.all([getChannel(user.id), getEntitlements(user.id)]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Channel & Bot"
        description={
          <span data-testid="channel-limit">
            Status koneksi bot moderator di channel YouTube-mu. Paket {entitlements.planName}: 1 dari {entitlements.maxChannels} channel terpakai.
          </span>
        }
      />
      {channel ? (
        <ChannelPanel
          channel={{
            title: channel.title,
            thumbnail: channel.thumbnail,
            youtubeChannelId: channel.youtubeChannelId,
            connectionStatus: channel.connectionStatus,
            autoStart: channel.autoStart,
          }}
        />
      ) : (
        <p className="text-muted-foreground text-sm">
          Belum ada channel.{" "}
          <Link href="/onboarding" className="underline underline-offset-4">
            Selesaikan onboarding
          </Link>
          .
        </p>
      )}
    </div>
  );
}
