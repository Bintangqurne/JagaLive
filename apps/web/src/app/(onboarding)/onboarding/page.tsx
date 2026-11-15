import { prisma } from "@jagalive/db";
import { BOT_HANDLE, detectPolicyPreset } from "@jagalive/shared";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { OnboardingWizard, type WizardInitialState, type YoutubeStepState } from "@/components/onboarding/wizard";
import { requireCreator } from "@/lib/auth/dal";
import { googleConfig } from "@/lib/auth/google";
import { sampleChannels, type FilterFormValues, type SampleChannel } from "@/lib/onboarding";
import { listMyChannels, YoutubeConnectionError } from "@/lib/youtube/connection";

export const metadata: Metadata = { title: "Onboarding" };

const NOTICE: Record<string, { tone: "success" | "error"; text: string }> = {
  connected: { tone: "success", text: "YouTube terhubung. Pilih channel yang ingin dijaga." },
  "google-denied": { tone: "error", text: "Izin YouTube dibatalkan. Tanpa izin itu JagaLive tidak bisa menghapus spam." },
  "google-state": { tone: "error", text: "Sesi izin kedaluwarsa. Coba hubungkan lagi." },
  "google-config": { tone: "error", text: "Klien Google belum dikonfigurasi di server (GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET)." },
  "youtube-scope": { tone: "error", text: "Izin “Kelola akun YouTube” tidak dicentang. Hubungkan lagi dan centang izin itu supaya spam bisa dihapus." },
  "youtube-offline": { tone: "error", text: "Google tidak memberi izin jangka panjang. Hubungkan lagi." },
  "youtube-failed": { tone: "error", text: "Gagal menghubungkan YouTube. Coba lagi beberapa saat lagi." },
};

export default async function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  const user = await requireCreator();
  if (user.onboardingCompletedAt) redirect("/dashboard");
  const params = await searchParams;
  const noticeKey = params.youtube === "connected" ? "connected" : typeof params.error === "string" ? params.error : null;

  const [channel, account] = await Promise.all([
    prisma.channel.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: "asc" },
      include: { settings: true, wordLists: true },
    }),
    prisma.user.findUnique({ where: { id: user.id }, select: { googleId: true, youtubeConnection: { select: { email: true } } } }),
  ]);

  // Akun yang masuk dengan Google memakai YouTube sungguhan; akun demo hasil seed tetap memakai channel contoh.
  const real = Boolean(account?.googleId) && googleConfig() !== null;
  let options: SampleChannel[] = real ? [] : sampleChannels(user.id, user.name);
  let youtube: YoutubeStepState | null = null;
  if (real) {
    youtube = { connectedAs: account?.youtubeConnection?.email ?? null, error: null };
    if (youtube.connectedAs) {
      try {
        options = (await listMyChannels(user.id)).map((c) => ({
          optionId: c.id,
          youtubeChannelId: c.id,
          title: c.title,
          thumbnail: c.thumbnail ?? "",
          handle: c.handle ?? "",
          subscribers: c.subscribers,
        }));
      } catch (error) {
        youtube.error =
          error instanceof YoutubeConnectionError && error.code === "revoked"
            ? "Izin YouTube sudah dicabut atau kedaluwarsa. Hubungkan ulang."
            : "Gagal membaca channel dari YouTube. Muat ulang halaman ini.";
      }
    }
  }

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

  return (
    <OnboardingWizard
      channels={options}
      botHandle={BOT_HANDLE}
      initial={initial}
      youtube={youtube}
      notice={noticeKey ? (NOTICE[noticeKey] ?? null) : null}
    />
  );
}
