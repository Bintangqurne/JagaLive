import { prisma } from "@jagalive/db";
import type { Metadata } from "next";
import Link from "next/link";

import { BotStatusCard } from "@/components/dashboard/bot-status";
import { ChannelPanel } from "@/components/dashboard/channel-panel";
import { PageHeader } from "@/components/dashboard/page-header";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { googleConfig } from "@/lib/auth/google";
import { getEntitlements } from "@/lib/billing/entitlements";
import { getChannel } from "@/lib/dashboard/queries";
import { getBotStatus } from "@/lib/live/youtube";

export const metadata: Metadata = { title: "Channel & Bot" };

const NOTICE: Record<string, { tone: "success" | "error"; text: string }> = {
  connected: { tone: "success", text: "YouTube terhubung kembali. Jalankan tes koneksi untuk memastikan semuanya siap." },
  "google-denied": { tone: "error", text: "Izin YouTube dibatalkan." },
  "google-state": { tone: "error", text: "Sesi izin kedaluwarsa. Coba hubungkan lagi." },
  "youtube-scope": { tone: "error", text: "Izin “Kelola akun YouTube” tidak dicentang. Hubungkan lagi dan centang izin itu." },
  "youtube-offline": { tone: "error", text: "Google tidak memberi izin jangka panjang. Hubungkan lagi." },
  "youtube-failed": { tone: "error", text: "Gagal menghubungkan YouTube. Coba lagi beberapa saat lagi." },
};

export default async function ChannelPage({ searchParams }: PageProps<"/dashboard/settings/channel">) {
  const user = await requireOnboardedCreator();
  const params = await searchParams;
  const [channel, entitlements, bot, account] = await Promise.all([
    getChannel(user.id),
    getEntitlements(user.id),
    getBotStatus(user.id),
    prisma.user.findUnique({ where: { id: user.id }, select: { googleId: true, youtubeConnection: { select: { email: true } } } }),
  ]);
  // Akun yang masuk dengan Google memakai izin YouTube sungguhan; akun demo tetap memakai alur bot simulasi.
  const youtube = account?.googleId && googleConfig() ? { connectedAs: account.youtubeConnection?.email ?? null } : null;
  const noticeKey = params.youtube === "connected" ? "connected" : typeof params.error === "string" ? params.error : null;
  const notice = noticeKey ? NOTICE[noticeKey] : undefined;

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
      {notice ? (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={
            notice.tone === "error"
              ? "border-destructive/40 bg-destructive/10 rounded-xl border px-4 py-3 text-sm"
              : "rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm"
          }
        >
          {notice.text}
        </p>
      ) : null}
      {channel ? <BotStatusCard status={bot} /> : null}
      {channel ? (
        <ChannelPanel
          channel={{
            title: channel.title,
            thumbnail: channel.thumbnail,
            youtubeChannelId: channel.youtubeChannelId,
            connectionStatus: channel.connectionStatus,
            autoStart: channel.autoStart,
          }}
          youtube={youtube}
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
