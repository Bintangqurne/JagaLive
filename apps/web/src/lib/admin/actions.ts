"use server";

import { allowTooBroad, analyze, ruleImpact, ruleImpactError, validateRule, type Rule } from "@jagalive/detection";
import { prisma } from "@jagalive/db";
import { effectiveRules, regexPerformanceIssue } from "@jagalive/engine";
import { DEMO_ACCOUNTS, SENSITIVITIES, type Sensitivity } from "@jagalive/shared";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAdmin } from "@/lib/auth/dal";
import { isDemoAdmin } from "@/lib/auth/demo";
import { periodEnd } from "@/lib/billing/gateway";
import { complaintReplySchema } from "@/lib/complaints/schemas";
import { getActiveRules, invalidateRulesCache } from "@/lib/detection/rules-store";
import { endSession } from "@/lib/live/engine";

import { logAudit } from "./audit";
import { planFormSchema, ruleFormSchema, testMessageSchema, type PlanFormValues, type RuleFormValues } from "./schemas";

/**
 * Server action panel admin. Setiap fungsi memeriksa ulang peran ADMIN di server (requireAdmin) dan
 * mencatat aksinya ke AdminAuditLog.
 */

export type AdminResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
const OK = { ok: true } as const;
const idSchema = z.string().min(3).max(64);

const refresh = () => revalidatePath("/admin", "layout");

/** Harga dan paket tampil juga di landing (/) dan halaman harga. */
const refreshPricing = () => {
  revalidatePath("/pricing");
  revalidatePath("/");
};

const isUniqueViolation = (error: unknown) => (error as { code?: string }).code === "P2002";

/**
 * Saat mode demo, siapa pun bisa masuk sebagai admin. Akun demo dilindungi dari suspend dan ganti paket supaya
 * login demo tetap berfungsi untuk semua pengunjung; aksi yang sama tetap bisa dicoba pada akun kreator lain.
 */
const DEMO_USER_IDS = new Set<string>(Object.values(DEMO_ACCOUNTS).map((account) => account.id));
const isProtectedDemoUser = (userId: string) => process.env.DEMO_MODE === "true" && DEMO_USER_IDS.has(userId);
const REAL_PROTECTED = "Akun asli tidak bisa ditindak oleh admin demo. Masuk sebagai admin sungguhan untuk melakukannya.";

/** Admin demo (bisa dipakai siapa saja) tidak boleh menindak akun asli yang masuk lewat Google. */
async function blockedForDemo(adminId: string, userId: string): Promise<boolean> {
  if (!isDemoAdmin(adminId)) return false;
  return (await prisma.user.count({ where: { id: userId, googleId: { not: null } } })) > 0;
}

const DEMO_PROTECTED = "Akun demo dilindungi selama mode demo supaya tetap bisa dipakai semua pengunjung. Coba pada akun kreator lain.";

/**
 * Pemeriksaan sebelum aturan global disimpan atau diaktifkan: regex tidak boleh lambat, dan aturan tidak boleh
 * terlalu luas (meloloskan banyak contoh spam atau menjaring banyak contoh pesan wajar). `replacingId` adalah
 * aturan yang sedang diubah, sehingga versi lamanya tidak ikut dihitung.
 */
async function checkRuleChange(candidate: Rule & { isActive: boolean }, replacingId?: string): Promise<string | null> {
  const pattern = candidate.pattern.trim();
  if (candidate.type === "REGEX") {
    const slow = regexPerformanceIssue(pattern);
    if (slow) return slow;
  }
  if (!candidate.isActive) return null;
  const rows = await prisma.globalRule.findMany({
    where: { isActive: true },
    select: { id: true, pattern: true, type: true, effect: true, weight: true, note: true },
    orderBy: { createdAt: "asc" },
  });
  const broad = allowTooBroad({ ...candidate, pattern });
  if (broad) return broad;
  const next = { pattern, type: candidate.type, effect: candidate.effect ?? "BLOCK", weight: candidate.weight, note: null };
  const others = rows.filter((row) => row.id !== replacingId);
  return ruleImpactError(ruleImpact(effectiveRules(rows), effectiveRules([...others, next])));
}

/**
 * Admin demo tidak boleh mematikan atau menghapus aturan blokir yang membuat contoh spam lolos: aturannya dipakai
 * semua channel, termasuk milik akun asli.
 */
async function removalBlocked(adminId: string, ruleId: string): Promise<string | null> {
  if (!isDemoAdmin(adminId)) return null;
  const rows = await prisma.globalRule.findMany({
    where: { isActive: true },
    select: { id: true, pattern: true, type: true, effect: true, weight: true, note: true },
    orderBy: { createdAt: "asc" },
  });
  const impact = ruleImpact(effectiveRules(rows), effectiveRules(rows.filter((row) => row.id !== ruleId)));
  return impact.newlyMissedSpam.length > 0
    ? `Aturan ini masih dipakai: tanpa aturan ini "${impact.newlyMissedSpam[0]}" akan lolos. Admin demo tidak bisa mematikannya.`
    : null;
}

// ───────────────────────────── Pengguna ─────────────────────────────

export async function setUserStatus(userId: string, status: "ACTIVE" | "SUSPENDED"): Promise<AdminResult> {
  const admin = await requireAdmin();
  const id = idSchema.safeParse(userId);
  if (!id.success || !z.enum(["ACTIVE", "SUSPENDED"]).safeParse(status).success) return fail("Permintaan tidak valid.");
  if (id.data === admin.id) return fail("Kamu tidak bisa mengubah status akunmu sendiri.");
  if (isProtectedDemoUser(id.data)) return fail(DEMO_PROTECTED);
  if (await blockedForDemo(admin.id, id.data)) return fail(REAL_PROTECTED);

  const user = await prisma.user.findUnique({ where: { id: id.data }, select: { id: true, role: true, status: true, email: true } });
  if (!user) return fail("Pengguna tidak ditemukan.");
  if (user.role === "ADMIN") return fail("Akun admin tidak bisa disuspend dari sini.");
  if (user.status === status) return fail(status === "SUSPENDED" ? "Pengguna sudah disuspend." : "Pengguna sudah aktif.");

  await prisma.user.update({ where: { id: user.id }, data: { status } });
  if (status === "SUSPENDED") {
    // Sesi live yang masih berjalan ikut ditutup supaya pemantauan berhenti dan kuota tercatat.
    const active = await prisma.liveSession.findMany({ where: { status: "ACTIVE", channel: { userId: user.id } }, select: { id: true } });
    for (const s of active) await endSession(s.id, new Date(), "suspended");
  }
  await logAudit(admin.id, status === "SUSPENDED" ? "user.suspend" : "user.activate", user.id, { email: user.email });
  refresh();
  return OK;
}

export async function changeUserPlan(userId: string, planId: string): Promise<AdminResult> {
  const admin = await requireAdmin();
  const uid = idSchema.safeParse(userId);
  const pid = idSchema.safeParse(planId);
  if (!uid.success || !pid.success) return fail("Permintaan tidak valid.");
  if (isProtectedDemoUser(uid.data)) return fail(DEMO_PROTECTED);
  if (await blockedForDemo(admin.id, uid.data)) return fail(REAL_PROTECTED);

  const [user, plan] = await Promise.all([
    prisma.user.findUnique({ where: { id: uid.data }, select: { id: true, role: true, subscription: { select: { plan: { select: { name: true } } } } } }),
    prisma.plan.findFirst({ where: { id: pid.data, isActive: true } }),
  ]);
  if (!user || user.role !== "CREATOR") return fail("Pengguna tidak ditemukan.");
  if (!plan) return fail("Paket tidak ditemukan atau tidak aktif.");
  const from = user.subscription?.plan.name ?? "Free";
  if (from === plan.name) return fail(`Pengguna sudah memakai paket ${plan.name}.`);

  const now = new Date();
  const period = { status: "ACTIVE" as const, currentPeriodStart: now, currentPeriodEnd: periodEnd(now, "MONTHLY"), liveSecondsUsed: 0, quotaResetAt: null, lapsedAt: null, lapsedFromPlan: null };
  await prisma.subscription.upsert({
    where: { userId: user.id },
    create: { userId: user.id, planId: plan.id, billingCycle: "MONTHLY", ...period },
    update: { planId: plan.id, billingCycle: "MONTHLY", ...period },
  });
  await logAudit(admin.id, "user.change-plan", user.id, { from, to: plan.name, note: "Diubah manual oleh admin" });
  refresh();
  return OK;
}

// ───────────────────────────── Paket ─────────────────────────────

export async function createPlan(input: PlanFormValues): Promise<AdminResult> {
  const admin = await requireAdmin();
  const parsed = planFormSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Data paket tidak valid.");
  try {
    const plan = await prisma.plan.create({ data: { ...parsed.data, description: parsed.data.description || null } });
    await logAudit(admin.id, "plan.create", plan.name, { priceMonthly: plan.priceMonthly });
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Sudah ada paket dengan nama itu.");
    throw error;
  }
  refresh();
  refreshPricing();
  return OK;
}

export async function updatePlan(planId: string, input: PlanFormValues): Promise<AdminResult> {
  const admin = await requireAdmin();
  const id = idSchema.safeParse(planId);
  const parsed = planFormSchema.safeParse(input);
  if (!id.success) return fail("Paket tidak ditemukan.");
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Data paket tidak valid.");

  const existing = await prisma.plan.findUnique({ where: { id: id.data } });
  if (!existing) return fail("Paket tidak ditemukan.");
  // Paket gratis dibutuhkan sebagai tujuan turun paket, jadi harus tetap gratis dan aktif.
  if (existing.priceMonthly === 0 && (parsed.data.priceMonthly !== 0 || !parsed.data.isActive)) {
    return fail("Paket gratis harus tetap gratis dan aktif.");
  }

  try {
    const next = await prisma.plan.update({ where: { id: existing.id }, data: { ...parsed.data, description: parsed.data.description || null } });
    const changes: Record<string, { from: string | number | boolean | null; to: string | number | boolean | null }> = {};
    for (const key of Object.keys(parsed.data) as (keyof PlanFormValues)[]) {
      if (existing[key] !== next[key] && !(key === "description" && !existing.description && !next.description)) {
        changes[key] = { from: existing[key], to: next[key] };
      }
    }
    await logAudit(admin.id, "plan.update", next.name, changes);
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Sudah ada paket dengan nama itu.");
    throw error;
  }
  refresh();
  refreshPricing();
  return OK;
}

export async function deletePlan(planId: string): Promise<AdminResult> {
  const admin = await requireAdmin();
  const id = idSchema.safeParse(planId);
  if (!id.success) return fail("Paket tidak ditemukan.");

  const plan = await prisma.plan.findUnique({
    where: { id: id.data },
    include: { _count: { select: { subscriptions: true, transactions: true } } },
  });
  if (!plan) return fail("Paket tidak ditemukan.");
  if (plan.priceMonthly === 0) return fail("Paket gratis tidak bisa dihapus.");
  if (plan._count.subscriptions > 0) return fail(`Masih ada ${plan._count.subscriptions} pelanggan di paket ini. Pindahkan dulu atau nonaktifkan paketnya.`);
  if (plan._count.transactions > 0) return fail("Paket punya riwayat transaksi, jadi tidak bisa dihapus. Nonaktifkan saja.");

  await prisma.plan.delete({ where: { id: plan.id } });
  await logAudit(admin.id, "plan.delete", plan.name);
  refresh();
  refreshPricing();
  return OK;
}

// ───────────────────────────── Transaksi ─────────────────────────────

/** Refund (simulasi). Hanya mengubah status transaksi; paket pengguna diubah terpisah di halaman Pengguna. */
export async function refundTransaction(transactionId: string, reason: string): Promise<AdminResult> {
  const admin = await requireAdmin();
  const id = idSchema.safeParse(transactionId);
  const why = z.string().trim().min(3, "Alasan minimal 3 karakter.").max(200, "Alasan maksimal 200 karakter.").safeParse(reason);
  if (!id.success) return fail("Transaksi tidak ditemukan.");
  if (!why.success) return fail(why.error.issues[0]?.message ?? "Alasan tidak valid.");

  const tx = await prisma.transaction.findUnique({ where: { id: id.data } });
  if (!tx) return fail("Transaksi tidak ditemukan.");
  if (await blockedForDemo(admin.id, tx.userId)) return fail(REAL_PROTECTED);
  if (tx.status !== "PAID") return fail("Hanya transaksi berstatus Lunas yang bisa di-refund.");

  const claimed = await prisma.transaction.updateMany({ where: { id: tx.id, status: "PAID" }, data: { status: "REFUNDED", refundedAt: new Date() } });
  if (claimed.count === 0) return fail("Transaksi sudah diproses.");
  await logAudit(admin.id, "transaction.refund", tx.orderId, { amount: tx.amount, reason: why.data });
  refresh();
  return OK;
}

// ───────────────────────────── Aturan deteksi ─────────────────────────────

export async function createRule(input: RuleFormValues): Promise<AdminResult> {
  const admin = await requireAdmin();
  const parsed = ruleFormSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Aturan tidak valid.");
  const invalid = validateRule(parsed.data) ?? (await checkRuleChange(parsed.data));
  if (invalid) return fail(invalid);

  try {
    await prisma.globalRule.create({
      data: { ...parsed.data, pattern: parsed.data.pattern.trim(), note: parsed.data.note || null, createdBy: admin.id },
    });
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Aturan dengan pola dan jenis yang sama sudah ada.");
    throw error;
  }
  await logAudit(admin.id, "rule.create", parsed.data.pattern, { type: parsed.data.type, effect: parsed.data.effect });
  invalidateRulesCache();
  refresh();
  return OK;
}

export async function updateRule(ruleId: string, input: RuleFormValues): Promise<AdminResult> {
  const admin = await requireAdmin();
  const id = idSchema.safeParse(ruleId);
  const parsed = ruleFormSchema.safeParse(input);
  if (!id.success) return fail("Aturan tidak ditemukan.");
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Aturan tidak valid.");
  const syntax = validateRule(parsed.data);
  if (syntax) return fail(syntax);

  const existing = await prisma.globalRule.findUnique({ where: { id: id.data } });
  if (!existing) return fail("Aturan tidak ditemukan.");
  const tooBroad = await checkRuleChange(parsed.data, existing.id);
  if (tooBroad) return fail(tooBroad);
  try {
    await prisma.globalRule.update({
      where: { id: existing.id },
      data: { ...parsed.data, pattern: parsed.data.pattern.trim(), note: parsed.data.note || null },
    });
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Aturan dengan pola dan jenis yang sama sudah ada.");
    throw error;
  }
  await logAudit(admin.id, "rule.update", parsed.data.pattern, { from: existing.pattern, type: parsed.data.type, weight: parsed.data.weight });
  invalidateRulesCache();
  refresh();
  return OK;
}

export async function setRuleActive(ruleId: string, isActive: boolean): Promise<AdminResult> {
  const admin = await requireAdmin();
  const id = idSchema.safeParse(ruleId);
  if (!id.success) return fail("Aturan tidak ditemukan.");
  const rule = await prisma.globalRule.findUnique({ where: { id: id.data } });
  if (!rule) return fail("Aturan tidak ditemukan.");
  if (isActive && !rule.isActive) {
    const candidate = { pattern: rule.pattern, type: rule.type, effect: rule.effect, weight: rule.weight, isActive: true };
    const invalid = validateRule(candidate) ?? (await checkRuleChange(candidate, rule.id));
    if (invalid) return fail(invalid);
  }

  if (!isActive && rule.isActive) {
    const blocked = await removalBlocked(admin.id, rule.id);
    if (blocked) return fail(blocked);
  }

  await prisma.globalRule.update({ where: { id: rule.id }, data: { isActive: !!isActive } });
  await logAudit(admin.id, isActive ? "rule.enable" : "rule.disable", rule.pattern, { type: rule.type });
  invalidateRulesCache();
  refresh();
  return OK;
}

export async function deleteRule(ruleId: string): Promise<AdminResult> {
  const admin = await requireAdmin();
  const id = idSchema.safeParse(ruleId);
  if (!id.success) return fail("Aturan tidak ditemukan.");
  const rule = await prisma.globalRule.findUnique({ where: { id: id.data } });
  if (!rule) return fail("Aturan tidak ditemukan.");

  const blocked = rule.isActive ? await removalBlocked(admin.id, rule.id) : null;
  if (blocked) return fail(blocked);

  await prisma.globalRule.delete({ where: { id: rule.id } });
  await logAudit(admin.id, "rule.delete", rule.pattern, { type: rule.type });
  invalidateRulesCache();
  refresh();
  return OK;
}

// ───────────────────────────── Antrean salah deteksi ─────────────────────────────

/**
 * Setujui laporan (pesan memang wajar). `allowPhrase` opsional: bila diisi, dibuat aturan ALLOW (kata kunci)
 * agar pesan serupa tidak terjaring lagi.
 */
export async function approveFalsePositive(logId: string, allowPhrase: string): Promise<AdminResult> {
  const admin = await requireAdmin();
  const id = idSchema.safeParse(logId);
  const parsedPhrase = z.string().trim().max(300, "Frasa maksimal 300 karakter.").safeParse(allowPhrase);
  if (!id.success) return fail("Laporan tidak ditemukan.");
  if (!parsedPhrase.success) return fail(parsedPhrase.error.issues[0]?.message ?? "Frasa tidak valid.");
  const phrase = parsedPhrase.data;

  const log = await prisma.moderationLog.findUnique({ where: { id: id.data } });
  if (!log || log.fpStatus !== "PENDING") return fail("Laporan tidak ditemukan atau sudah ditinjau.");

  if (phrase) {
    const rule = { pattern: phrase, type: "KEYWORD" as const };
    const existingRule = await prisma.globalRule.findUnique({ where: { pattern_type: rule }, select: { id: true, effect: true } });
    // Aturan blokir dengan pola yang sama tidak boleh diam-diam berubah menjadi pengecualian.
    if (existingRule?.effect === "BLOCK") {
      return fail(`"${phrase}" adalah aturan blokir. Pakai frasa yang lebih spesifik, mis. "${phrase} inventory".`);
    }
    const invalid =
      validateRule(rule) ?? (await checkRuleChange({ ...rule, effect: "ALLOW", weight: 1, isActive: true }, existingRule?.id));
    if (invalid) return fail(invalid);
    await prisma.globalRule.upsert({
      where: { pattern_type: { pattern: phrase, type: "KEYWORD" } },
      create: { ...rule, effect: "ALLOW", weight: 1, note: "Dari laporan salah deteksi", createdBy: admin.id },
      update: { effect: "ALLOW", isActive: true },
    });
    invalidateRulesCache();
  }
  await prisma.moderationLog.update({ where: { id: log.id }, data: { fpStatus: "APPROVED", fpReviewedAt: new Date() } });
  await logAudit(admin.id, "fp.approve", phrase || log.message.slice(0, 60), { effect: phrase ? "ALLOW" : "tanpa aturan", logId: log.id });
  refresh();
  return OK;
}

export async function rejectFalsePositive(logId: string): Promise<AdminResult> {
  const admin = await requireAdmin();
  const id = idSchema.safeParse(logId);
  if (!id.success) return fail("Laporan tidak ditemukan.");
  const log = await prisma.moderationLog.findUnique({ where: { id: id.data } });
  if (!log || log.fpStatus !== "PENDING") return fail("Laporan tidak ditemukan atau sudah ditinjau.");

  await prisma.moderationLog.update({ where: { id: log.id }, data: { fpStatus: "REJECTED", fpReviewedAt: new Date() } });
  await logAudit(admin.id, "fp.reject", log.message.slice(0, 60), { logId: log.id });
  refresh();
  return OK;
}

// ───────────────────────────── Uji pesan ─────────────────────────────

export interface TestResult {
  sensitivity: Sensitivity;
  threshold: number;
  isSpam: boolean;
  score: number;
  layer: string | null;
  matchedRule: string | null;
}

/** Jalankan engine dengan aturan aktif pada satu pesan, di ketiga tingkat sensitivitas. */
export async function testMessage(message: string): Promise<AdminResult<{ normalized: string; results: TestResult[]; signals: { layer: string; rule: string; strength: number }[] }>> {
  await requireAdmin();
  const parsed = testMessageSchema.safeParse(message);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Pesan tidak valid.");

  const rules = await getActiveRules();
  const runs = SENSITIVITIES.map((sensitivity) => ({ sensitivity, result: analyze(parsed.data, { sensitivity, rules }) }));
  const normal = runs.find((r) => r.sensitivity === "NORMAL")!.result;
  return {
    ok: true,
    normalized: normal.normalized,
    signals: normal.signals.slice(0, 8).map(({ layer, rule, strength }) => ({ layer, rule, strength })),
    results: runs.map(({ sensitivity, result }) => ({
      sensitivity,
      threshold: result.threshold,
      isSpam: result.isSpam,
      score: result.score,
      layer: result.layer,
      matchedRule: result.matchedRule,
    })),
  };
}


// ───────────────────────────── Penarikan donasi (simulasi) ─────────────────────────────

/** Cairkan penarikan (simulasi: hanya mengubah status). Hanya dari REQUESTED, dan hanya satu pemanggil yang berhasil. */
export async function approvePayout(payoutId: string): Promise<AdminResult> {
  const admin = await requireAdmin();
  const id = idSchema.safeParse(payoutId);
  if (!id.success) return fail("Penarikan tidak ditemukan.");
  const payout = await prisma.payout.findUnique({ where: { id: id.data }, include: { user: { select: { email: true } } } });
  if (!payout) return fail("Penarikan tidak ditemukan.");
  if (await blockedForDemo(admin.id, payout.userId)) return fail(REAL_PROTECTED);
  const claimed = await prisma.payout.updateMany({ where: { id: payout.id, status: "REQUESTED" }, data: { status: "COMPLETED", processedAt: new Date() } });
  if (claimed.count === 0) return fail("Penarikan sudah diproses.");
  await logAudit(admin.id, "payout.approve", payout.user.email, { amount: payout.amount, fee: payout.fee, destination: payout.destination });
  refresh();
  return OK;
}

/** Tolak penarikan dengan alasan; saldo kreator otomatis kembali (penarikan ditolak tidak dihitung). */
export async function rejectPayout(payoutId: string, reason: string): Promise<AdminResult> {
  const admin = await requireAdmin();
  const id = idSchema.safeParse(payoutId);
  const why = z.string().trim().min(3, "Alasan minimal 3 karakter.").max(200, "Alasan maksimal 200 karakter.").safeParse(reason);
  if (!id.success) return fail("Penarikan tidak ditemukan.");
  if (!why.success) return fail(why.error.issues[0]?.message ?? "Alasan tidak valid.");
  const payout = await prisma.payout.findUnique({ where: { id: id.data }, include: { user: { select: { email: true } } } });
  if (!payout) return fail("Penarikan tidak ditemukan.");
  if (await blockedForDemo(admin.id, payout.userId)) return fail(REAL_PROTECTED);
  const claimed = await prisma.payout.updateMany({
    where: { id: payout.id, status: "REQUESTED" },
    data: { status: "REJECTED", processedAt: new Date(), note: why.data },
  });
  if (claimed.count === 0) return fail("Penarikan sudah diproses.");
  await logAudit(admin.id, "payout.reject", payout.user.email, { amount: payout.amount, reason: why.data });
  refresh();
  return OK;
}

/** Balas pengaduan dan/atau ubah statusnya. Balasan tampil di riwayat pengaduan kreator. */
export async function updateComplaint(complaintId: string, input: { status: string; reply: string }): Promise<AdminResult> {
  const admin = await requireAdmin();
  const id = idSchema.safeParse(complaintId);
  const parsed = complaintReplySchema.safeParse(input);
  if (!id.success) return fail("Pengaduan tidak ditemukan.");
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Data tidak valid.");
  const complaint = await prisma.complaint.findUnique({ where: { id: id.data }, include: { user: { select: { email: true } } } });
  if (!complaint) return fail("Pengaduan tidak ditemukan.");
  if (await blockedForDemo(admin.id, complaint.userId)) return fail(REAL_PROTECTED);
  const { status, reply } = parsed.data;
  await prisma.complaint.update({
    where: { id: complaint.id },
    data: {
      status,
      adminReply: reply || complaint.adminReply,
      resolvedAt: status === "RESOLVED" ? (complaint.resolvedAt ?? new Date()) : null,
    },
  });
  await logAudit(admin.id, "complaint.update", complaint.user.email, { subject: complaint.subject, status, replied: reply.length > 0 });
  refresh();
  revalidatePath("/dashboard/complaints");
  return OK;
}
