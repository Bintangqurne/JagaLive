import "server-only";

import { cache } from "react";

import { getQuota } from "@/lib/dashboard/queries";

const DAY_MS = 86_400_000;

/** Hak yang diberikan paket pengguna saat ini (setelah masa berlaku langganan disinkronkan). */
export interface Entitlements {
  planName: string;
  aiDetection: boolean;
  analytics: boolean;
  logRetentionDays: number;
  maxChannels: number;
  /** Log yang lebih tua dari ini tidak ditampilkan dan tidak ikut ekspor. */
  retentionCutoff: Date;
}

export const getEntitlements = cache(async (userId: string): Promise<Entitlements> => {
  const quota = await getQuota(userId);
  return {
    planName: quota.planName,
    aiDetection: quota.features.aiDetection,
    analytics: quota.features.analytics,
    logRetentionDays: quota.features.logRetentionDays,
    maxChannels: quota.features.maxChannels,
    retentionCutoff: new Date(Date.now() - quota.features.logRetentionDays * DAY_MS),
  };
});
