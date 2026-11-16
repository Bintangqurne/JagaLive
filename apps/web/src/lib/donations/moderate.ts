import "server-only";

import { analyze, classifyResult, type AnalysisContext } from "@jagalive/detection";
import { prisma } from "@jagalive/db";
import { defaultAiClassifier } from "@jagalive/engine";

import { getActiveRules } from "@/lib/detection/rules-store";

export interface DonationModeration {
  messageHidden: boolean;
  nameHidden: boolean;
  /** Alasan singkat untuk kreator (tidak ditampilkan ke penonton). */
  reason: string | null;
}

export const CLEAN: DonationModeration = { messageHidden: false, nameHidden: false, reason: null };

/**
 * Konteks deteksi untuk teks donasi milik `userId`: aturan global + daftar kata channel pertama kreator.
 * Tautan dalam pesan donasi selalu dicurigai (blockAllLinks): donasi sah hampir tidak pernah berisi tautan.
 */
async function contextFor(userId: string): Promise<{ context: AnalysisContext; ai: boolean }> {
  const [channel, subscription] = await Promise.all([
    prisma.channel.findFirst({
      where: { userId },
      orderBy: { createdAt: "asc" },
      select: { settings: { select: { sensitivity: true } }, wordLists: { select: { type: true, word: true } } },
    }),
    prisma.subscription.findUnique({ where: { userId }, select: { plan: { select: { aiDetection: true } } } }),
  ]);
  const words = channel?.wordLists ?? [];
  return {
    context: {
      rules: await getActiveRules(),
      sensitivity: channel?.settings?.sensitivity ?? "NORMAL",
      blockAllLinks: true,
      blockSuspiciousDomains: true,
      channelBlacklist: words.filter((w) => w.type === "BLACKLIST").map((w) => w.word),
      channelWhitelist: words.filter((w) => w.type === "WHITELIST").map((w) => w.word),
    },
    ai: subscription?.plan.aiDetection ?? false,
  };
}

/**
 * Periksa pesan dan nama donatur dengan mesin anti-judol yang sama dengan live chat. Hasilnya tidak menolak donasi
 * (uang tetap masuk); hanya menentukan apa yang boleh ditampilkan dan dibacakan di alert.
 */
export async function moderateDonation(userId: string, donorName: string, message: string): Promise<DonationModeration> {
  const { context, ai } = await contextFor(userId);

  let messageHidden = false;
  let reason: string | null = null;
  if (message.trim()) {
    let result = analyze(message, context);
    if (ai) result = await classifyResult(message, result, defaultAiClassifier(), { grayZoneOnly: { minBaseSignal: 0.15 }, maxStrength: 0.85 });
    if (result.isSpam) {
      messageHidden = true;
      reason = `Pesan: ${result.matchedRule ?? "terdeteksi spam"}`;
    }
  }

  const nameResult = analyze(donorName, context);
  const nameHidden = nameResult.isSpam;
  if (nameHidden) reason = [reason, `Nama: ${nameResult.matchedRule ?? "terdeteksi spam"}`].filter(Boolean).join(" · ");

  return { messageHidden, nameHidden, reason };
}
