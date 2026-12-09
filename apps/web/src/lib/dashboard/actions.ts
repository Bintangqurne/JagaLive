"use server";

import { analyze } from "@jagalive/detection";
import { prisma } from "@jagalive/db";
import { ACTION_POLICY_PRESETS, computeSessionStats } from "@jagalive/shared";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireOnboardedCreator } from "@/lib/auth/dal";
import { generateOrderId, paymentGateway, periodEnd } from "@/lib/billing/gateway";
import { createSnapTransaction, midtransConfig, MidtransError, type PaymentOutcome } from "@/lib/billing/midtrans";
import type { SnapPayload } from "@/lib/billing/snap-client";
import { applyPaidTransaction, failTransaction, settleOrder } from "@/lib/billing/settle";
import { getActiveRules } from "@/lib/detection/rules-store";
import { brandOptionsOf, findActiveSession, findActiveYoutubeSession, reapStaleSessions } from "@/lib/live/engine";
import { unbanOnUndo } from "@/lib/live/youtube";
import { checkYoutubeAccess, disconnectYoutube, type ConnectionCheck } from "@/lib/youtube/connection";

import {
  checkoutSchema,
  settingsFormSchema,
  whitelistedUserSchema,
  wordSchema,
  MAX_WORDS_PER_LIST,
  type CheckoutValues,
  type SettingsFormValues,
  type WhitelistedUserValues,
} from "./schemas";

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
const OK = { ok: true } as const;
const idSchema = z.string().min(5).max(64);

async function ownChannel(userId: string) {
  return prisma.channel.findFirst({ where: { userId }, orderBy: { createdAt: "asc" } });
}

function refreshDashboard() {
  revalidatePath("/dashboard", "layout");
}

// ───────────────────────────── Log moderasi ─────────────────────────────

/** Log milik pengguna ini (lewat sesi → channel), atau null. */
async function ownedLog(userId: string, logId: string) {
  const id = idSchema.safeParse(logId);
  if (!id.success) return null;
  return prisma.moderationLog.findFirst({ where: { id: id.data, session: { channel: { userId } } } });
}

/** Hitung ulang statistik sesi dari log supaya selalu konsisten dengan tabel log. */
async function recomputeSessionStats(sessionId: string) {
  const logs = await prisma.moderationLog.findMany({ where: { sessionId }, select: { action: true, undone: true } });
  await prisma.liveSession.update({ where: { id: sessionId }, data: computeSessionStats(logs) });
}

/**
 * Batalkan tindakan (Undo / Unban). Pada siaran YouTube, worker ikut mencabut timeout/ban di YouTube dalam beberapa
 * detik; pesan yang sudah dihapus tidak bisa dikembalikan.
 */
export async function undoLog(logId: string): Promise<ActionResult> {
  const user = await requireOnboardedCreator();
  const log = await ownedLog(user.id, logId);
  if (!log) return fail("Log tidak ditemukan.");
  if (log.undone) return fail("Tindakan ini sudah dibatalkan.");

  await prisma.moderationLog.update({ where: { id: log.id }, data: { undone: true, ...unbanOnUndo(log) } });
  await recomputeSessionStats(log.sessionId);
  refreshDashboard();
  return OK;
}

/** Laporkan salah deteksi: tindakan dibatalkan dan laporan masuk antrean tinjauan admin. */
export async function reportFalsePositive(logId: string): Promise<ActionResult> {
  const user = await requireOnboardedCreator();
  const log = await ownedLog(user.id, logId);
  if (!log) return fail("Log tidak ditemukan.");
  if (log.detectionLayer === "MANUAL") return fail("Tindakan manual bukan hasil deteksi otomatis.");
  if (log.fpStatus !== "NONE") return fail("Pesan ini sudah pernah dilaporkan.");

  await prisma.moderationLog.update({ where: { id: log.id }, data: { undone: true, fpStatus: "PENDING", ...unbanOnUndo(log) } });
  await recomputeSessionStats(log.sessionId);
  refreshDashboard();
  return OK;
}

// ───────────────────────────── Pengaturan moderasi ─────────────────────────────

export async function saveModerationSettings(input: SettingsFormValues): Promise<ActionResult> {
  const user = await requireOnboardedCreator();
  const parsed = settingsFormSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Pengaturan tidak valid.");
  const channel = await ownChannel(user.id);
  if (!channel) return fail("Channel belum terhubung.");

  const { policyPreset, ...rest } = parsed.data;
  const data = policyPreset === "kustom" ? rest : { ...rest, actionPolicy: ACTION_POLICY_PRESETS[policyPreset].policy };
  await prisma.moderationSettings.upsert({
    where: { channelId: channel.id },
    create: { channelId: channel.id, actionPolicy: ACTION_POLICY_PRESETS.standar.policy, ...data },
    update: data,
  });
  refreshDashboard();
  return OK;
}

const listTypeSchema = z.enum(["BLACKLIST", "WHITELIST", "BRAND"]);

export async function addChannelWord(type: "BLACKLIST" | "WHITELIST" | "BRAND", word: string): Promise<ActionResult> {
  const user = await requireOnboardedCreator();
  const listType = listTypeSchema.safeParse(type);
  const parsedWord = wordSchema.safeParse(word);
  if (!listType.success) return fail("Jenis daftar tidak valid.");
  if (!parsedWord.success) return fail(parsedWord.error.issues[0]?.message ?? "Kata tidak valid.");
  const channel = await ownChannel(user.id);
  if (!channel) return fail("Channel belum terhubung.");

  const existing = await prisma.channelWordList.findMany({ where: { channelId: channel.id, type: listType.data }, select: { word: true } });
  if (existing.length >= MAX_WORDS_PER_LIST) return fail(`Maksimal ${MAX_WORDS_PER_LIST} kata per daftar.`);
  if (existing.some((w) => w.word.toLowerCase() === parsedWord.data.toLowerCase())) return fail("Kata ini sudah ada di daftar.");

  await prisma.channelWordList.create({ data: { channelId: channel.id, word: parsedWord.data, type: listType.data } });
  refreshDashboard();
  return OK;
}

export async function removeChannelWord(wordId: string): Promise<ActionResult> {
  const user = await requireOnboardedCreator();
  const id = idSchema.safeParse(wordId);
  if (!id.success) return fail("Kata tidak ditemukan.");
  const removed = await prisma.channelWordList.deleteMany({ where: { id: id.data, channel: { userId: user.id } } });
  if (removed.count === 0) return fail("Kata tidak ditemukan.");
  refreshDashboard();
  return OK;
}

export async function addWhitelistedUser(input: WhitelistedUserValues): Promise<ActionResult> {
  const user = await requireOnboardedCreator();
  const parsed = whitelistedUserSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Data pengguna tidak valid.");
  const channel = await ownChannel(user.id);
  if (!channel) return fail("Channel belum terhubung.");

  const duplicate = await prisma.whitelistedUser.findUnique({
    where: { channelId_youtubeUserId: { channelId: channel.id, youtubeUserId: parsed.data.youtubeUserId } },
  });
  if (duplicate) return fail("Pengguna dengan ID ini sudah ada di daftar.");
  if ((await prisma.whitelistedUser.count({ where: { channelId: channel.id } })) >= 100) return fail("Maksimal 100 pengguna.");

  await prisma.whitelistedUser.create({ data: { channelId: channel.id, ...parsed.data } });
  refreshDashboard();
  return OK;
}

export async function removeWhitelistedUser(id: string): Promise<ActionResult> {
  const user = await requireOnboardedCreator();
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return fail("Pengguna tidak ditemukan.");
  const removed = await prisma.whitelistedUser.deleteMany({ where: { id: parsedId.data, channel: { userId: user.id } } });
  if (removed.count === 0) return fail("Pengguna tidak ditemukan.");
  refreshDashboard();
  return OK;
}

export interface BrandTestResult {
  /** true bila pesan akan dihapus. */
  removed: boolean;
  layer: string | null;
  reason: string | null;
}

/**
 * Uji sebuah pesan terhadap pengaturan channel yang SUDAH TERSIMPAN (sama dengan yang dipakai saat live),
 * supaya kreator bisa memeriksa perlindungan merek sebelum live.
 */
export async function testBrandMessage(message: string): Promise<ActionResult<{ result: BrandTestResult }>> {
  const user = await requireOnboardedCreator();
  const text = z.string().trim().min(1, "Pesan wajib diisi.").max(500, "Maksimal 500 karakter.").safeParse(message);
  if (!text.success) return fail(text.error.issues[0]?.message ?? "Pesan tidak valid.");

  const channel = await prisma.channel.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
    include: { settings: true, wordLists: true, whitelistedUsers: true },
  });
  if (!channel) return fail("Channel belum terhubung.");
  const brand = brandOptionsOf({ channel });
  if (!brand) return fail("Aktifkan perlindungan merek dan isi minimal satu nama produk (lalu simpan) untuk mencoba.");

  const analysis = analyze(text.data, {
    rules: await getActiveRules(),
    sensitivity: channel.settings?.sensitivity ?? "NORMAL",
    blockAllLinks: channel.settings?.blockAllLinks ?? false,
    blockSuspiciousDomains: channel.settings?.blockSuspiciousDomains ?? true,
    channelBlacklist: channel.wordLists.filter((w) => w.type === "BLACKLIST").map((w) => w.word),
    channelWhitelist: channel.wordLists.filter((w) => w.type === "WHITELIST").map((w) => w.word),
    brand,
  });
  return { ok: true, result: { removed: analysis.isSpam, layer: analysis.layer, reason: analysis.matchedRule } };
}

// ───────────────────────────── Channel ─────────────────────────────

export type { ConnectionCheck };

/**
 * Tes koneksi. Channel yang dihubungkan lewat Google: pemeriksaan sungguhan ke YouTube. Akun demo: disimulasikan.
 */
export async function testChannelConnection(): Promise<ActionResult<{ checks: ConnectionCheck[]; connected: boolean }>> {
  const user = await requireOnboardedCreator();
  const channel = await ownChannel(user.id);
  if (!channel) return fail("Channel belum ada.");

  if (await prisma.youtubeConnection.count({ where: { userId: user.id } })) {
    const result = await checkYoutubeAccess(user.id, channel.youtubeChannelId);
    await prisma.channel.update({ where: { id: channel.id }, data: { connectionStatus: result.ok ? "CONNECTED" : "ERROR" } });
    refreshDashboard();
    return { ok: true, checks: result.checks, connected: result.ok };
  }
  if (await isGoogleAccount(user.id)) return fail("Hubungkan YouTube terlebih dahulu.");

  await new Promise((resolve) => setTimeout(resolve, 1200));
  await prisma.channel.update({ where: { id: channel.id }, data: { connectionStatus: "CONNECTED" } });
  refreshDashboard();
  return {
    ok: true,
    connected: true,
    checks: [
      { label: `Terhubung ke channel ${channel.title}`, passed: true },
      { label: "@JagaLiveBot terdeteksi sebagai moderator", passed: true },
      { label: "Izin menghapus pesan dan menjatuhkan timeout aktif", passed: true },
    ],
  };
}

async function isGoogleAccount(userId: string): Promise<boolean> {
  return (await prisma.user.count({ where: { id: userId, googleId: { not: null } } })) > 0;
}

/**
 * Putuskan channel: pemantauan berhenti sampai koneksi dites ulang. Untuk channel yang dihubungkan lewat Google, izin
 * YouTube juga dicabut di Google dan dihapus dari JagaLive. Ditolak selama ada sesi live aktif.
 */
export async function disconnectChannel(): Promise<ActionResult> {
  const user = await requireOnboardedCreator();
  const channel = await ownChannel(user.id);
  if (!channel) return fail("Channel belum ada.");

  await reapStaleSessions(user.id);
  if ((await findActiveSession(user.id)) || (await findActiveYoutubeSession(user.id))) {
    return fail("Hentikan sesi live yang sedang berjalan terlebih dahulu.");
  }

  await disconnectYoutube(user.id);
  // Bot ikut dimatikan supaya tidak diam-diam memakai kuota begitu channel dihubungkan lagi.
  await prisma.channel.update({ where: { id: channel.id }, data: { connectionStatus: "PENDING_MOD", botEnabled: false } });
  refreshDashboard();
  return OK;
}

export async function setAutoStart(enabled: boolean): Promise<ActionResult> {
  const user = await requireOnboardedCreator();
  const channel = await ownChannel(user.id);
  if (!channel) return fail("Channel belum ada.");
  await prisma.channel.update({ where: { id: channel.id }, data: { autoStart: z.boolean().parse(enabled) } });
  refreshDashboard();
  return OK;
}

// ───────────────────────────── Billing (simulasi) ─────────────────────────────

/**
 * Checkout paket. Transaksi dibuat PENDING, lalu:
 * - Midtrans Sandbox dikonfigurasi (MIDTRANS_SERVER_KEY): mengembalikan token Snap; langganan baru aktif setelah
 *   pembayaran terkonfirmasi (webhook atau `confirmPayment`).
 * - Tidak dikonfigurasi: "dibayar" lewat SimulatedGateway dan langganan langsung aktif untuk satu periode penuh
 *   (prabayar) dengan kuota jam live direset.
 */
export async function checkout(input: CheckoutValues): Promise<ActionResult<{ orderId: string; snap?: SnapPayload }>> {
  const user = await requireOnboardedCreator();
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) return fail("Data checkout tidak valid.");
  const { planId, cycle, method } = parsed.data;

  const plan = await prisma.plan.findFirst({ where: { id: planId, isActive: true } });
  if (!plan) return fail("Paket tidak ditemukan.");
  const amount = cycle === "YEARLY" ? plan.priceYearly : plan.priceMonthly;
  if (amount <= 0) return fail("Paket Free tidak perlu dibayar. Gunakan tombol turun ke Free.");

  let transaction;
  for (let attempt = 0; attempt < 5 && !transaction; attempt++) {
    try {
      transaction = await prisma.transaction.create({
        data: { userId: user.id, planId: plan.id, orderId: generateOrderId(), amount, billingCycle: cycle, status: "PENDING", paymentMethod: method },
      });
    } catch (error) {
      if ((error as { code?: string }).code !== "P2002") throw error; // bentrok nomor order: coba lagi
    }
  }
  if (!transaction) return fail("Gagal membuat transaksi. Coba lagi.");

  let config;
  try {
    config = midtransConfig();
  } catch (error) {
    await failTransaction(transaction.orderId);
    return fail(error instanceof MidtransError ? error.message : "Konfigurasi Midtrans tidak valid.");
  }

  if (config) {
    try {
      const snap = await createSnapTransaction(config, {
        orderId: transaction.orderId,
        amount,
        customer: { name: user.name, email: user.email },
        item: { id: plan.id, name: `JagaLive ${plan.name} (${cycle === "YEARLY" ? "tahunan" : "bulanan"})` },
      });
      await prisma.transaction.update({ where: { id: transaction.id }, data: { snapToken: snap.token } });
      refreshDashboard();
      return { ok: true, orderId: transaction.orderId, snap: { token: snap.token, clientKey: config.clientKey, snapJsUrl: config.snapJsUrl } };
    } catch (error) {
      await failTransaction(transaction.orderId);
      return fail(error instanceof MidtransError ? `Midtrans: ${error.message}` : "Gagal menghubungi Midtrans. Coba lagi.");
    }
  }

  const charge = await paymentGateway.charge({ orderId: transaction.orderId, amount, method });
  if (charge.status !== "PAID") {
    await failTransaction(transaction.orderId);
    return fail("Pembayaran gagal. Coba metode lain.");
  }
  await applyPaidTransaction(transaction.orderId);
  refreshDashboard();
  return { ok: true, orderId: transaction.orderId };
}

/**
 * Dipanggil browser setelah popup Snap selesai/ditutup: cek status order ke Midtrans lalu terapkan. Di localhost webhook
 * Midtrans tidak bisa masuk, jadi jalur ini yang mengaktifkan paket. Hanya untuk order milik pengguna sendiri.
 */
export async function confirmPayment(orderId: string): Promise<ActionResult<{ outcome: PaymentOutcome }>> {
  const user = await requireOnboardedCreator();
  const id = z.string().min(5).max(64).safeParse(orderId);
  if (!id.success) return fail("Nomor order tidak valid.");
  const tx = await prisma.transaction.findFirst({ where: { orderId: id.data, userId: user.id }, select: { status: true } });
  if (!tx) return fail("Transaksi tidak ditemukan.");
  if (tx.status === "PAID" || tx.status === "REFUNDED") return { ok: true, outcome: tx.status === "PAID" ? "PAID" : "FAILED" };

  // Order yang tercatat gagal diperiksa ulang: pembayar bisa berhasil dengan metode lain pada order yang sama.
  const result = await settleOrder(id.data);
  if ("error" in result) {
    if (tx.status === "FAILED") return { ok: true, outcome: "FAILED" };
    return fail(
      result.error === "amount-mismatch"
        ? "Jumlah pembayaran tidak cocok dengan tagihan. Hubungi admin."
        : "Belum bisa memastikan status pembayaran. Coba lagi sebentar lagi.",
    );
  }
  if (result.applied) refreshDashboard();
  return { ok: true, outcome: result.outcome };
}

/** Token Snap berlaku 24 jam; sesudahnya pembayaran harus dibuat ulang. */
const SNAP_TOKEN_MS = 24 * 60 * 60_000;

/** Lanjutkan pembayaran yang tertunda (popup Midtrans ditutup sebelum membayar). Hanya untuk order milik sendiri. */
export async function resumePayment(orderId: string): Promise<ActionResult<{ snap: SnapPayload }>> {
  const user = await requireOnboardedCreator();
  const id = z.string().min(5).max(64).safeParse(orderId);
  if (!id.success) return fail("Nomor order tidak valid.");
  const tx = await prisma.transaction.findFirst({
    where: { orderId: id.data, userId: user.id, status: "PENDING" },
    select: { orderId: true, snapToken: true, createdAt: true },
  });
  if (!tx) return fail("Transaksi ini tidak sedang menunggu pembayaran.");
  let config;
  try {
    config = midtransConfig();
  } catch (error) {
    return fail(error instanceof MidtransError ? error.message : "Konfigurasi Midtrans tidak valid.");
  }
  if (!config || !tx.snapToken || Date.now() - tx.createdAt.getTime() > SNAP_TOKEN_MS) {
    return fail("Tautan pembayaran ini sudah kedaluwarsa. Buat pembayaran baru lewat tombol paket di atas.");
  }
  return { ok: true, snap: { token: tx.snapToken, clientKey: config.clientKey, snapJsUrl: config.snapJsUrl } };
}

/** Turun ke paket Free: berlaku langsung, pemakaian jam periode ini tetap dihitung. */
export async function downgradeToFree(): Promise<ActionResult> {
  const user = await requireOnboardedCreator();
  const free = await prisma.plan.findFirst({ where: { priceMonthly: 0, isActive: true }, orderBy: { sortOrder: "asc" } });
  if (!free) return fail("Paket Free tidak tersedia.");

  await reapStaleSessions(user.id);
  if ((await findActiveSession(user.id)) || (await findActiveYoutubeSession(user.id))) {
    return fail("Hentikan sesi live yang sedang berjalan terlebih dahulu.");
  }

  const now = new Date();
  const current = await prisma.subscription.findUnique({ where: { userId: user.id }, select: { plan: { select: { priceMonthly: true } } } });
  // Berhenti berlangganan dari paket berbayar dihitung churn (lapsedAt), tetapi bukan "lapse otomatis" (lapsedFromPlan kosong).
  const churn = current && current.plan.priceMonthly > 0 ? { lapsedAt: now, lapsedFromPlan: null } : {};
  await prisma.subscription.upsert({
    where: { userId: user.id },
    create: { userId: user.id, planId: free.id, status: "ACTIVE", billingCycle: "MONTHLY", currentPeriodStart: now, currentPeriodEnd: periodEnd(now, "MONTHLY") },
    update: { planId: free.id, status: "ACTIVE", billingCycle: "MONTHLY", currentPeriodStart: now, currentPeriodEnd: periodEnd(now, "MONTHLY"), quotaResetAt: null, ...churn },
  });
  refreshDashboard();
  return OK;
}
