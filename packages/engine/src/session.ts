import type { Prisma } from "@jagalive/db";
import type { BrandOptions } from "@jagalive/detection";
import { actionPolicySchema, DEFAULT_ACTION_POLICY, PLAN_DEFINITIONS, quotaSeconds } from "@jagalive/shared";

import type { BatchInput } from "./moderate";
import { getActiveRules } from "./rules";

/** Data sesi yang dibutuhkan untuk memoderasi: pengaturan channel, daftar kata, dan paket pemiliknya. */
export const sessionInclude = {
  channel: {
    include: {
      settings: true,
      wordLists: true,
      whitelistedUsers: true,
      user: { select: { id: true, status: true, subscription: { include: { plan: true } } } },
    },
  },
} satisfies Prisma.LiveSessionInclude;

export type SessionWithContext = Prisma.LiveSessionGetPayload<{ include: typeof sessionInclude }>;

const FREE_PLAN_HOURS = PLAN_DEFINITIONS[0]!.liveHoursQuota;

/** Pengaturan perlindungan merek channel ini, atau undefined bila nonaktif / belum ada nama produk. */
export function brandOptionsOf(session: {
  channel: {
    settings: { brandProtection: boolean; brandBlockDisparage: boolean; brandBlockComparison: boolean } | null;
    wordLists: { type: string; word: string }[];
  };
}): BrandOptions | undefined {
  const settings = session.channel.settings;
  if (!settings?.brandProtection) return undefined;
  const terms = session.channel.wordLists.filter((w) => w.type === "BRAND").map((w) => w.word);
  if (terms.length === 0) return undefined;
  return { terms, disparage: settings.brandBlockDisparage, comparison: settings.brandBlockComparison };
}

/** Kuota (detik) dan pemakaian dari sesi yang sudah selesai. null = tanpa batas. */
export function quotaOf(session: SessionWithContext): { totalSeconds: number | null; usedBeforeSeconds: number } {
  const subscription = session.channel.user.subscription;
  const hours = subscription ? subscription.plan.liveHoursQuota : FREE_PLAN_HOURS;
  return { totalSeconds: quotaSeconds(hours ?? null), usedBeforeSeconds: subscription?.liveSecondsUsed ?? 0 };
}

/** Bagian masukan `moderateBatch` yang berasal dari pengaturan channel dan paket (tanpa riwayat dan pesan). */
export type SessionModerationConfig = Pick<
  BatchInput,
  "context" | "policy" | "simulationMode" | "checkAuthorNames" | "floodProtection" | "emergencyMode" | "aiDetection" | "emergencyUntil"
>;

export async function moderationConfigOf(session: SessionWithContext): Promise<SessionModerationConfig> {
  const settings = session.channel.settings;
  return {
    context: {
      // Aturan global dari database (dikelola admin); bila kosong dipakai aturan bawaan paket.
      rules: await getActiveRules(),
      sensitivity: settings?.sensitivity ?? "NORMAL",
      blockAllLinks: settings?.blockAllLinks ?? false,
      blockSuspiciousDomains: settings?.blockSuspiciousDomains ?? true,
      channelBlacklist: session.channel.wordLists.filter((w) => w.type === "BLACKLIST").map((w) => w.word),
      channelWhitelist: session.channel.wordLists.filter((w) => w.type === "WHITELIST").map((w) => w.word),
      whitelistedUserIds: session.channel.whitelistedUsers.map((u) => u.youtubeUserId),
      // Perlindungan merek: hanya aktif bila kreator menyalakannya dan sudah mengisi nama produk.
      brand: brandOptionsOf(session),
    },
    policy: actionPolicySchema.safeParse(settings?.actionPolicy).data ?? DEFAULT_ACTION_POLICY,
    simulationMode: settings?.simulationMode ?? false,
    checkAuthorNames: settings?.checkAuthorNames ?? true,
    floodProtection: settings?.floodProtection ?? true,
    emergencyMode: settings?.emergencyMode ?? false,
    aiDetection: session.channel.user.subscription?.plan.aiDetection ?? false,
    emergencyUntil: session.emergencyUntil?.getTime() ?? null,
  };
}
