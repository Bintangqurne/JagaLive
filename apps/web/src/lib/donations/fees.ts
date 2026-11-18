import "server-only";

import { prisma } from "@jagalive/db";
import { PLAN_DEFINITIONS } from "@jagalive/shared";

import { platformFeeFor } from "./balance";

const FREE_FEE_PERCENT = PLAN_DEFINITIONS[0]!.donationFeePercent;

/** Persen biaya donasi untuk kreator menurut paketnya sekarang (tanpa langganan = paket Free). */
export async function donationFeePercentFor(userId: string): Promise<number> {
  const subscription = await prisma.subscription.findUnique({ where: { userId }, select: { plan: { select: { donationFeePercent: true } } } });
  return subscription?.plan.donationFeePercent ?? FREE_FEE_PERCENT;
}

/** Biaya platform (Rupiah) untuk donasi sebesar `amount` kepada kreator ini. */
export async function platformFeeForRecipient(userId: string, amount: number): Promise<number> {
  return platformFeeFor(amount, await donationFeePercentFor(userId));
}
