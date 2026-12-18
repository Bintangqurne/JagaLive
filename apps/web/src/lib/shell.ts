import "server-only";

import { prisma } from "@jagalive/db";

import type { ShellTeam } from "@/components/layout/app-sidebar";
import type { ShellUser } from "@/components/layout/sidebar-account";
import type { CurrentUser } from "@/lib/auth/dal";
import { syncSubscription } from "@/lib/billing/subscription";

export function toShellUser(user: CurrentUser): ShellUser {
  return { name: user.name, email: user.email, avatar: user.image };
}

/** Data sidebar kreator: channel miliknya (pemilih di bagian atas) dan nama paket aktif. */
export async function getCreatorTeams(user: CurrentUser): Promise<ShellTeam[]> {
  await syncSubscription(user.id);
  const [channels, subscription] = await Promise.all([
    prisma.channel.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, select: { title: true } }),
    prisma.subscription.findUnique({ where: { userId: user.id }, select: { plan: { select: { name: true } } } }),
  ]);
  const plan = `Paket ${subscription?.plan.name ?? "Free"}`;
  return channels.length > 0 ? channels.map((c) => ({ name: c.title, plan })) : [{ name: user.name, plan }];
}