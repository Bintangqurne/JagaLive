"use server";

import { prisma } from "@jagalive/db";
import { revalidatePath } from "next/cache";

import { requireOnboardedCreator } from "@/lib/auth/dal";

import { PAYOUT_FEE } from "./balance";
import { loadBalance } from "./balance-server";
import { maskDestination, payoutRequestSchema, type PayoutRequestValues } from "./payout-schemas";

export type PayoutActionResult = { ok: true } | { ok: false; error: string };

/**
 * Ajukan penarikan (SIMULASI). Saldo diperiksa dan penarikan dibuat dalam satu transaksi Serializable, sehingga dua
 * permintaan bersamaan tidak bisa sama-sama lolos dengan saldo yang sama.
 */
export async function requestPayout(input: PayoutRequestValues): Promise<PayoutActionResult> {
  const user = await requireOnboardedCreator();
  const parsed = payoutRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Data penarikan tidak valid." };
  const { provider, accountName, accountNumber, amount } = parsed.data;
  if (amount <= PAYOUT_FEE) return { ok: false, error: "Nominal harus lebih besar dari biaya penarikan." };

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const balance = await loadBalance(user.id, tx);
          if (amount > balance.available) return { ok: false as const, error: "Saldo tidak cukup." };
          await tx.payout.create({
            data: { userId: user.id, amount, fee: PAYOUT_FEE, destination: maskDestination(provider, accountName, accountNumber) },
          });
          return { ok: true as const };
        },
        { isolationLevel: "Serializable" },
      );
      if (result.ok) revalidatePath("/dashboard/donations", "layout");
      return result;
    } catch (error) {
      // P2034: konflik serialisasi; coba lagi dengan saldo terbaru.
      if ((error as { code?: string }).code !== "P2034" || attempt === 2) throw error;
    }
  }
  return { ok: false, error: "Gagal mengajukan penarikan. Coba lagi." };
}
