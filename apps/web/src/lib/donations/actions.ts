"use server";

import { prisma } from "@jagalive/db";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import { requireOnboardedCreator } from "@/lib/auth/dal";
import { createSnapTransaction, midtransConfig, MidtransError, type PaymentOutcome } from "@/lib/billing/midtrans";
import { settleOrder } from "@/lib/billing/settle";
import { clientIp } from "@/lib/client-ip";
import { rateLimit } from "@/lib/rate-limit";
import type { SnapPayload } from "@/lib/billing/snap-client";

import { SMALL_DONATION_LIMIT, SMALL_DONATION_PAYMENTS } from "./balance";
import { generateDonationOrderId, generateOverlayToken, slugFromName } from "./ids";
import { moderateDonation } from "./moderate";
import { IMAGE_SLOTS } from "./alert-style";
import {
  alertAppearanceSchema,
  alertSoundSchema,
  createDonationSchema,
  donationGoalSchema,
  donationPageSchema,
  type AlertAppearanceValues,
  type AlertSoundValues,
  type CreateDonationValues,
  type DonationGoalValues,
  type DonationPageValues,
} from "./schemas";
import { applyPaidDonation, failDonation } from "./settle";

export type DonationActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
const OK = { ok: true } as const;

function refresh() {
  revalidatePath("/dashboard/donations", "layout");
}

// ───────────────────────────── Penonton (publik, tanpa login) ─────────────────────────────

/** Batas pembuatan order per alamat IP agar halaman publik tidak dipakai membanjiri database. Dalam memori per proses. */
const ORDER_LIMIT = 8;
const ORDER_WINDOW_MS = 10 * 60_000;
const recentOrders = new Map<string, number[]>();

function allowOrder(key: string, now = Date.now()): boolean {
  const recent = (recentOrders.get(key) ?? []).filter((t) => now - t < ORDER_WINDOW_MS);
  if (recent.length >= ORDER_LIMIT) {
    recentOrders.set(key, recent);
    return false;
  }
  recent.push(now);
  recentOrders.set(key, recent);
  if (recentOrders.size > 5_000) {
    for (const [k, v] of recentOrders) if (v.every((t) => now - t >= ORDER_WINDOW_MS)) recentOrders.delete(k);
  }
  return true;
}

/** Batas order per halaman kreator (semua pengunjung digabung), supaya memalsukan alamat IP tidak membuka batas. */
const PAGE_LIMIT = { max: 120, windowMs: ORDER_WINDOW_MS };

async function clientKey(): Promise<string> {
  return clientIp(await headers());
}

/**
 * Buat donasi PENDING lalu mulai pembayaran. Midtrans dikonfigurasi: mengembalikan token Snap. Tanpa Midtrans (mode
 * simulasi) donasi langsung dianggap lunas, lengkap dengan moderasi dan alert.
 */
export async function createDonation(input: CreateDonationValues): Promise<DonationActionResult<{ orderId: string; snap?: SnapPayload }>> {
  const parsed = createDonationSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Data donasi tidak valid.");
  const { slug, donorName, donorEmail, amount, message } = parsed.data;

  if (!allowOrder(await clientKey()) || !rateLimit(`donasi:${slug.toLowerCase()}`, PAGE_LIMIT).allowed) {
    return fail("Terlalu banyak percobaan donasi. Coba lagi beberapa menit lagi.");
  }

  const page = await prisma.donationPage.findUnique({ where: { slug }, omit: { customSound: true }, include: { user: { select: { status: true } } } });
  if (!page || !page.isActive || page.user.status !== "ACTIVE") return fail("Halaman donasi tidak ditemukan atau sedang tidak aktif.");
  if (amount < page.minAmount) return fail(`Donasi minimal Rp${page.minAmount.toLocaleString("id-ID")}.`);

  let donation;
  for (let attempt = 0; attempt < 3 && !donation; attempt++) {
    try {
      donation = await prisma.donation.create({
        data: { recipientId: page.userId, orderId: generateDonationOrderId(), donorName, donorEmail: donorEmail || null, amount, message },
      });
    } catch (error) {
      if ((error as { code?: string }).code !== "P2002") throw error;
    }
  }
  if (!donation) return fail("Gagal membuat donasi. Coba lagi.");

  let config;
  try {
    config = midtransConfig();
  } catch (error) {
    await failDonation(donation.orderId);
    return fail(error instanceof MidtransError ? error.message : "Konfigurasi pembayaran tidak valid.");
  }

  if (config) {
    try {
      const snap = await createSnapTransaction(config, {
        orderId: donation.orderId,
        amount,
        customer: { name: donorName, email: donorEmail || undefined },
        item: { id: `donasi-${page.slug}`, name: `Donasi untuk ${page.displayName}` },
        // Donasi kecil hanya QRIS/e-wallet: biaya tetap VA (±Rp4.000) lebih besar dari biaya platform.
        ...(amount < SMALL_DONATION_LIMIT ? { enabledPayments: SMALL_DONATION_PAYMENTS } : {}),
      });
      return { ok: true, orderId: donation.orderId, snap: { token: snap.token, clientKey: config.clientKey, snapJsUrl: config.snapJsUrl } };
    } catch (error) {
      await failDonation(donation.orderId);
      return fail(error instanceof MidtransError ? `Midtrans: ${error.message}` : "Gagal menghubungi Midtrans. Coba lagi.");
    }
  }

  await applyPaidDonation(donation.orderId, "simulasi");
  refresh();
  return { ok: true, orderId: donation.orderId };
}

/** Dipanggil browser penonton setelah popup Snap selesai: cek status ke Midtrans lalu terapkan. */
export async function confirmDonation(orderId: string): Promise<DonationActionResult<{ outcome: PaymentOutcome }>> {
  const id = z.string().regex(/^DN-\d{8}-[0-9A-F]{10}$/).safeParse(orderId);
  if (!id.success) return fail("Nomor order tidak valid.");
  const donation = await prisma.donation.findUnique({ where: { orderId: id.data }, select: { status: true } });
  if (!donation) return fail("Donasi tidak ditemukan.");
  if (donation.status === "PAID") return { ok: true, outcome: "PAID" };

  // Donasi yang tercatat gagal diperiksa ulang: pembayar bisa berhasil dengan metode lain pada order yang sama.
  const result = await settleOrder(id.data);
  if ("error" in result) {
    if (donation.status === "FAILED") return { ok: true, outcome: "FAILED" };
    return fail(result.error === "amount-mismatch" ? "Jumlah pembayaran tidak cocok. Hubungi kreator." : "Belum bisa memastikan status pembayaran. Coba lagi sebentar lagi.");
  }
  if (result.applied) refresh();
  return { ok: true, outcome: result.outcome };
}

// ───────────────────────────── Kreator ─────────────────────────────

/** Aktifkan halaman donasi (sekali): slug awal dari nama, token overlay baru. */
export async function enableDonationPage(): Promise<DonationActionResult<{ slug: string }>> {
  const user = await requireOnboardedCreator();
  const existing = await prisma.donationPage.findUnique({ where: { userId: user.id }, select: { slug: true } });
  if (existing) return { ok: true, slug: existing.slug };

  const base = slugFromName(user.name).replace(/^(.{0,2})$/, "kreator");
  for (let attempt = 0; attempt < 6; attempt++) {
    const suffix = attempt === 0 ? "" : `-${Math.floor(1000 + Math.random() * 9000)}`;
    const slug = `${base}${suffix}`.slice(0, 30);
    if (!donationPageSchema.shape.slug.safeParse(slug).success) continue;
    try {
      await prisma.donationPage.create({ data: { userId: user.id, slug, displayName: user.name.slice(0, 40), overlayToken: generateOverlayToken() } });
      refresh();
      return { ok: true, slug };
    } catch (error) {
      if ((error as { code?: string }).code !== "P2002") throw error;
    }
  }
  return fail("Gagal membuat halaman donasi. Coba lagi.");
}

export async function saveDonationPage(input: DonationPageValues): Promise<DonationActionResult> {
  const user = await requireOnboardedCreator();
  const parsed = donationPageSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Pengaturan tidak valid.");
  const page = await prisma.donationPage.findUnique({ where: { userId: user.id }, select: { userId: true } });
  if (!page) return fail("Aktifkan halaman donasi terlebih dahulu.");
  try {
    await prisma.donationPage.update({ where: { userId: user.id }, data: { ...parsed.data, bio: parsed.data.bio || null } });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") return fail("Nama halaman (slug) itu sudah dipakai kreator lain.");
    throw error;
  }
  refresh();
  return OK;
}

/** Atur target donasi. Nominal kosong menghapus target; "restart" memulai hitungan dari sekarang. */
export async function saveDonationGoal(input: DonationGoalValues): Promise<DonationActionResult> {
  const user = await requireOnboardedCreator();
  const parsed = donationGoalSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Target tidak valid.");
  const page = await prisma.donationPage.findUnique({ where: { userId: user.id }, select: { goalStartedAt: true } });
  if (!page) return fail("Aktifkan halaman donasi terlebih dahulu.");
  const { title, amount, restart } = parsed.data;
  if (amount === null) {
    await prisma.donationPage.update({ where: { userId: user.id }, data: { goalTitle: null, goalAmount: null, goalStartedAt: null } });
  } else {
    await prisma.donationPage.update({
      where: { userId: user.id },
      data: { goalTitle: title || null, goalAmount: amount, goalStartedAt: restart || !page.goalStartedAt ? new Date() : page.goalStartedAt },
    });
  }
  refresh();
  return OK;
}

/** Ganti rahasia URL overlay (mis. bila URL lama bocor). URL lama langsung tidak berlaku. */
export async function resetOverlayToken(): Promise<DonationActionResult> {
  const user = await requireOnboardedCreator();
  const result = await prisma.donationPage.updateMany({ where: { userId: user.id }, data: { overlayToken: generateOverlayToken() } });
  if (result.count === 0) return fail("Aktifkan halaman donasi terlebih dahulu.");
  refresh();
  return OK;
}

/** Putar ulang alert sebuah donasi lunas di overlay. */
export async function replayDonation(donationId: string): Promise<DonationActionResult> {
  const user = await requireOnboardedCreator();
  const id = z.string().min(5).max(64).safeParse(donationId);
  if (!id.success) return fail("Donasi tidak ditemukan.");
  const result = await prisma.donation.updateMany({ where: { id: id.data, recipientId: user.id, status: "PAID" }, data: { alertAt: new Date() } });
  if (result.count === 0) return fail("Donasi tidak ditemukan.");
  refresh();
  return OK;
}

/** Kirim alert uji ke overlay (tidak dihitung ke target, leaderboard, atau saldo). */
export async function sendTestAlert(input: { message: string; amount: number }): Promise<DonationActionResult> {
  const user = await requireOnboardedCreator();
  const parsed = z
    .object({ message: z.string().trim().max(255), amount: z.number().int().min(1000).max(10_000_000) })
    .safeParse(input);
  if (!parsed.success) return fail("Data alert uji tidak valid.");
  const page = await prisma.donationPage.findUnique({ where: { userId: user.id }, select: { userId: true } });
  if (!page) return fail("Aktifkan halaman donasi terlebih dahulu.");

  // Pesan uji melewati moderasi yang sama: kreator bisa melihat langsung bagaimana pesan judol ditampilkan.
  const moderation = await moderateDonation(user.id, "Donatur Uji", parsed.data.message);
  const now = new Date();
  await prisma.donation.create({
    data: {
      recipientId: user.id,
      orderId: generateDonationOrderId(),
      donorName: "Donatur Uji",
      amount: parsed.data.amount,
      message: parsed.data.message,
      messageHidden: moderation.messageHidden,
      nameHidden: moderation.nameHidden,
      moderationReason: moderation.reason,
      status: "PAID",
      paymentMethod: "uji",
      paidAt: now,
      alertAt: now,
      isTest: true,
      platformFee: 0,
    },
  });
  refresh();
  return OK;
}

/** Simpan pengaturan suara alert (efek saat muncul, volume, suara pembaca). */
export async function saveAlertSound(input: AlertSoundValues): Promise<DonationActionResult> {
  const user = await requireOnboardedCreator();
  const parsed = alertSoundSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Pengaturan suara tidak valid.");
  const page = await prisma.donationPage.findUnique({ where: { userId: user.id }, select: { customSound: true } });
  if (!page) return fail("Aktifkan halaman donasi terlebih dahulu.");
  if (parsed.data.alertSound === "custom" && !page.customSound) return fail("Unggah suara sendiri terlebih dahulu.");
  await prisma.donationPage.update({ where: { userId: user.id }, data: parsed.data });
  refresh();
  return OK;
}

/** Simpan tampilan alert (posisi, warna, animasi, ukuran, batas gambar spesial). */
export async function saveAlertAppearance(input: AlertAppearanceValues): Promise<DonationActionResult> {
  const user = await requireOnboardedCreator();
  const parsed = alertAppearanceSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Pengaturan tampilan tidak valid.");
  const page = await prisma.donationPage.findUnique({ where: { userId: user.id }, select: { userId: true } });
  if (!page) return fail("Aktifkan halaman donasi terlebih dahulu.");
  await prisma.donationPage.update({ where: { userId: user.id }, data: { ...parsed.data, alertColor: parsed.data.alertColor.toUpperCase() } });
  refresh();
  return OK;
}

/** Hapus gambar alert pada slot (default | special). */
export async function removeAlertImage(slot: string): Promise<DonationActionResult> {
  const user = await requireOnboardedCreator();
  if (!(IMAGE_SLOTS as readonly string[]).includes(slot)) return fail("Slot gambar tidak dikenal.");
  await prisma.alertMedia.deleteMany({ where: { userId: user.id, slot } });
  refresh();
  return OK;
}

/** Hapus suara unggahan; bila sedang dipakai, efek kembali ke "Ting". */
export async function removeCustomSound(): Promise<DonationActionResult> {
  const user = await requireOnboardedCreator();
  const page = await prisma.donationPage.findUnique({ where: { userId: user.id }, select: { alertSound: true } });
  if (!page) return fail("Aktifkan halaman donasi terlebih dahulu.");
  await prisma.donationPage.update({
    where: { userId: user.id },
    data: { customSound: null, customSoundType: null, customSoundName: null, ...(page.alertSound === "custom" ? { alertSound: "ting" } : {}) },
  });
  refresh();
  return OK;
}
