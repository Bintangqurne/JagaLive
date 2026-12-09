import "server-only";

import { prisma } from "@jagalive/db";

import type { PaymentOutcome } from "@/lib/billing/midtrans";
import { platformFeeForRecipient } from "./fees";
import { moderateDonation } from "./moderate";

export interface DonationSettleResult {
  outcome: PaymentOutcome;
  applied: boolean;
}

/**
 * Tandai donasi LUNAS: pesan diperiksa mesin anti-judol, lalu alert dijadwalkan (`alertAt`). Idempoten: hanya satu
 * pemanggil yang mengubahnya menjadi PAID (webhook dan konfirmasi dari browser bisa bersamaan). Donasi yang sempat GAGAL
 * tetap bisa lunas, mis. kartu ditolak lalu dibayar dengan metode lain pada nomor order yang sama.
 */
export async function applyPaidDonation(orderId: string, paymentType?: string, now = new Date()): Promise<DonationSettleResult | null> {
  const donation = await prisma.donation.findUnique({ where: { orderId } });
  if (!donation) return null;
  if (donation.status === "PAID") return { outcome: "PAID", applied: false };

  // Moderasi dihitung sebelum klaim; gagal moderasi tidak boleh menahan uang yang sudah masuk, jadi bila error
  // pesan disembunyikan (aman) dan kreator bisa meninjaunya.
  const moderation = await moderateDonation(donation.recipientId, donation.donorName, donation.message).catch(() => ({
    messageHidden: donation.message.trim().length > 0,
    nameHidden: false,
    reason: "Moderasi gagal; pesan disembunyikan sementara",
  }));

  // Biaya dikunci menurut paket kreator saat lunas; naik/turun paket kemudian tidak mengubah donasi lama.
  const platformFee = donation.isTest ? 0 : await platformFeeForRecipient(donation.recipientId, donation.amount);

  const claimed = await prisma.donation.updateMany({
    where: { id: donation.id, status: { in: ["PENDING", "FAILED"] } },
    data: {
      status: "PAID",
      platformFee,
      paidAt: now,
      alertAt: now,
      messageHidden: moderation.messageHidden,
      nameHidden: moderation.nameHidden,
      moderationReason: moderation.reason,
      ...(paymentType ? { paymentMethod: paymentType } : {}),
    },
  });
  return { outcome: "PAID", applied: claimed.count > 0 };
}

export async function failDonation(orderId: string): Promise<DonationSettleResult | null> {
  const donation = await prisma.donation.findUnique({ where: { orderId } });
  if (!donation) return null;
  if (donation.status !== "PENDING") return { outcome: donation.status === "PAID" ? "PAID" : "FAILED", applied: false };
  const claimed = await prisma.donation.updateMany({ where: { id: donation.id, status: "PENDING" }, data: { status: "FAILED" } });
  return { outcome: "FAILED", applied: claimed.count > 0 };
}
