import "server-only";

import { prisma } from "@jagalive/db";
import { PLAN_DEFINITIONS } from "@jagalive/shared";

import { requireAdmin } from "@/lib/auth/dal";
import { isDemoAdmin, maskIdentities, visibleIdentity } from "@/lib/auth/demo";
import { syncExpiredSubscriptions } from "@/lib/billing/subscription";

import { computeBusinessMetrics } from "./metrics";

/** Query baca untuk panel admin. Hasil berupa data biasa (tanggal sebagai ISO string). */

const DAY_MS = 86_400_000;

/** Kolom nama/email pada baris tabel admin (disamarkan untuk admin demo bila akunnya asli). */
function rowIdentity(user: { name: string; email: string; googleId: string | null }, viewerId: string) {
  const { name, email } = visibleIdentity(user, viewerId);
  return { userName: name, userEmail: email };
}

// ───────────────────────────── Ringkasan bisnis ─────────────────────────────

export interface MonthPoint {
  month: string;
  label: string;
  revenue: number;
  transactions: number;
}

export interface BusinessOverview {
  mrr: number;
  arr: number;
  payingCustomers: number;
  /** Persen pelanggan berbayar yang batal atau menunggak, dari semua pelanggan berbayar (aktif + batal/menunggak). */
  churnRate: number;
  arpu: number;
  totalCreators: number;
  newCreators30d: number;
  revenueByMonth: MonthPoint[];
  revenueThisMonth: number;
  planMix: { name: string; users: number }[];
  platform30d: { sessions: number; messages: number; spam: number };
  pendingReports: number;
  recentTransactions: AdminTransactionRow[];
  recentAudit: AuditRow[];
}

const MONTH_FMT = new Intl.DateTimeFormat("id-ID", { month: "short", year: "2-digit", timeZone: "Asia/Jakarta" });

export async function getBusinessOverview(now = new Date()): Promise<BusinessOverview> {
  await syncExpiredSubscriptions(now);
  const since30 = new Date(now.getTime() - 30 * DAY_MS);
  const since6m = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [subs, creators, newCreators, paid, plans, sessions, pendingReports, recentTx, recentAudit] = await Promise.all([
    prisma.subscription.findMany({ where: { user: { role: "CREATOR" } }, include: { plan: true } }),
    prisma.user.count({ where: { role: "CREATOR" } }),
    prisma.user.count({ where: { role: "CREATOR", createdAt: { gte: since30 } } }),
    prisma.transaction.findMany({
      where: { status: "PAID", paidAt: { gte: since6m } },
      select: { amount: true, paidAt: true },
    }),
    prisma.plan.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.liveSession.aggregate({
      where: { startedAt: { gte: since30 } },
      _count: true,
      _sum: { messagesChecked: true, spamDeleted: true },
    }),
    prisma.moderationLog.count({ where: { fpStatus: "PENDING" } }),
    getTransactions(5),
    getAuditLogs(6),
  ]);

  const lapsedRecently = subs.filter((s) => s.lapsedAt !== null && s.lapsedAt >= since30 && s.plan.priceMonthly === 0).length;
  const metrics = computeBusinessMetrics(
    subs.map((s) => ({ status: s.status, billingCycle: s.billingCycle, priceMonthly: s.plan.priceMonthly, priceYearly: s.plan.priceYearly })),
    lapsedRecently,
  );

  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    return { key: `${d.getFullYear()}-${d.getMonth()}`, label: MONTH_FMT.format(d) };
  });
  const byMonth = new Map<string, MonthPoint>(
    months.map((m) => [m.key, { month: m.key, label: m.label, revenue: 0, transactions: 0 }]),
  );
  for (const t of paid) {
    const point = t.paidAt ? byMonth.get(`${t.paidAt.getFullYear()}-${t.paidAt.getMonth()}`) : undefined;
    if (point) {
      point.revenue += t.amount;
      point.transactions++;
    }
  }
  const revenueByMonth = [...byMonth.values()];

  const mix = new Map(plans.map((p) => [p.id, { name: p.name, users: 0 }]));
  for (const s of subs) {
    const entry = mix.get(s.planId);
    if (entry) entry.users++;
  }

  return {
    mrr: metrics.mrr,
    arr: metrics.mrr * 12,
    payingCustomers: metrics.payingCustomers,
    churnRate: metrics.churnRate,
    arpu: metrics.arpu,
    totalCreators: creators,
    newCreators30d: newCreators,
    revenueByMonth,
    revenueThisMonth: revenueByMonth.at(-1)?.revenue ?? 0,
    planMix: [...mix.values()],
    platform30d: { sessions: sessions._count, messages: sessions._sum.messagesChecked ?? 0, spam: sessions._sum.spamDeleted ?? 0 },
    pendingReports,
    recentTransactions: recentTx,
    recentAudit,
  };
}

// ───────────────────────────── Pengguna ─────────────────────────────

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: "CREATOR" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED";
  planName: string;
  planStatus: string | null;
  usedSeconds: number;
  quotaHours: number | null;
  channelCount: number;
  sessionCount: number;
  createdAt: string;
}

export async function getUsers(): Promise<AdminUserRow[]> {
  const viewer = await requireAdmin();
  await syncExpiredSubscriptions();
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      subscription: { include: { plan: true } },
      channels: { select: { _count: { select: { sessions: true } } } },
    },
  });
  return users.map((u) => ({
    id: u.id,
    ...visibleIdentity(u, viewer.id),
    image: isDemoAdmin(viewer.id) && u.googleId !== null ? null : u.image,
    role: u.role,
    status: u.status,
    planName: u.role === "ADMIN" ? "—" : (u.subscription?.plan.name ?? "Free"),
    planStatus: u.subscription?.status ?? null,
    usedSeconds: u.subscription?.liveSecondsUsed ?? 0,
    quotaHours: u.subscription ? u.subscription.plan.liveHoursQuota : PLAN_DEFINITIONS[0]!.liveHoursQuota,
    channelCount: u.channels.length,
    sessionCount: u.channels.reduce((n, c) => n + c._count.sessions, 0),
    createdAt: u.createdAt.toISOString(),
  }));
}

export async function getPlanOptions() {
  return prisma.plan.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } });
}

// ───────────────────────────── Paket ─────────────────────────────

export interface AdminPlanRow {
  id: string;
  name: string;
  description: string | null;
  priceMonthly: number;
  priceYearly: number;
  liveHoursQuota: number | null;
  maxChannels: number;
  aiDetection: boolean;
  logRetentionDays: number;
  analytics: boolean;
  donationFeePercent: number;
  sortOrder: number;
  isActive: boolean;
  subscribers: number;
}

export async function getPlans(): Promise<AdminPlanRow[]> {
  const plans = await prisma.plan.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { subscriptions: true } } } });
  return plans.map(({ _count, ...p }) => ({ ...p, subscribers: _count.subscriptions }));
}

// ───────────────────────────── Transaksi ─────────────────────────────

export interface AdminTransactionRow {
  id: string;
  orderId: string;
  createdAt: string;
  userName: string;
  userEmail: string;
  planName: string;
  cycle: "MONTHLY" | "YEARLY";
  method: string | null;
  amount: number;
  status: "PENDING" | "PAID" | "FAILED" | "REFUNDED";
}

export async function getTransactions(take = 500): Promise<AdminTransactionRow[]> {
  const viewer = await requireAdmin();
  const rows = await prisma.transaction.findMany({
    orderBy: { createdAt: "desc" },
    take,
    include: { user: { select: { name: true, email: true, googleId: true } }, plan: { select: { name: true } } },
  });
  return rows.map((t) => ({
    id: t.id,
    orderId: t.orderId,
    createdAt: t.createdAt.toISOString(),
    ...rowIdentity(t.user, viewer.id),
    planName: t.plan.name,
    cycle: t.billingCycle,
    method: t.paymentMethod,
    amount: t.amount,
    status: t.status,
  }));
}

// ───────────────────────────── Deteksi ─────────────────────────────

export interface AdminRuleRow {
  id: string;
  pattern: string;
  type: "KEYWORD" | "REGEX" | "DOMAIN";
  effect: "BLOCK" | "ALLOW";
  weight: number;
  note: string | null;
  isActive: boolean;
  createdAt: string;
}

export async function getRules(): Promise<AdminRuleRow[]> {
  const rules = await prisma.globalRule.findMany({ orderBy: [{ createdAt: "desc" }, { pattern: "asc" }] });
  return rules.map((r) => ({
    id: r.id,
    pattern: r.pattern,
    type: r.type,
    effect: r.effect,
    weight: r.weight,
    note: r.note,
    isActive: r.isActive,
    createdAt: r.createdAt.toISOString(),
  }));
}

export interface FalsePositiveRow {
  id: string;
  createdAt: string;
  channelTitle: string;
  authorName: string;
  message: string;
  normalized: string;
  layer: string;
  rule: string | null;
  score: number;
}

export async function getFalsePositiveQueue(): Promise<FalsePositiveRow[]> {
  const logs = await prisma.moderationLog.findMany({
    where: { fpStatus: "PENDING" },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { session: { select: { channel: { select: { title: true } } } } },
  });
  return logs.map((l) => ({
    id: l.id,
    createdAt: l.createdAt.toISOString(),
    channelTitle: l.session.channel.title,
    authorName: l.authorName,
    message: l.message,
    normalized: l.normalizedMessage,
    layer: l.detectionLayer,
    rule: l.matchedRule,
    score: l.score,
  }));
}

// ───────────────────────────── Audit ─────────────────────────────

export interface AuditRow {
  id: string;
  createdAt: string;
  adminName: string;
  action: string;
  target: string;
  metadata: unknown;
}

export async function getAuditLogs(take = 100): Promise<AuditRow[]> {
  const viewer = await requireAdmin();
  // Target dan detail audit bisa memuat email akun asli; admin demo tidak boleh melihatnya.
  const secrets = isDemoAdmin(viewer.id)
    ? (await prisma.user.findMany({ where: { googleId: { not: null } }, select: { email: true, name: true } })).flatMap((u) => [u.email, u.name])
    : [];
  const rows = await prisma.adminAuditLog.findMany({
    orderBy: { createdAt: "desc" },
    take,
    include: { admin: { select: { name: true } } },
  });
  return rows.map((a) => ({
    id: a.id,
    createdAt: a.createdAt.toISOString(),
    adminName: a.admin.name,
    action: a.action,
    target: maskIdentities(a.target, secrets),
    metadata: maskIdentities(a.metadata, secrets),
  }));
}

// ───────────────────────────── Penarikan donasi ─────────────────────────────

export interface AdminPayoutRow {
  id: string;
  createdAt: string;
  userName: string;
  userEmail: string;
  amount: number;
  fee: number;
  destination: string;
  status: "REQUESTED" | "COMPLETED" | "REJECTED";
  note: string | null;
  processedAt: string | null;
}

export async function getPayouts(take = 300): Promise<AdminPayoutRow[]> {
  const viewer = await requireAdmin();
  const rows = await prisma.payout.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take,
    include: { user: { select: { name: true, email: true, googleId: true } } },
  });
  return rows.map((p) => ({
    id: p.id,
    createdAt: p.createdAt.toISOString(),
    ...rowIdentity(p.user, viewer.id),
    amount: p.amount,
    fee: p.fee,
    destination: isDemoAdmin(viewer.id) && p.user.googleId !== null ? "Disembunyikan" : p.destination,
    status: p.status,
    note: p.note,
    processedAt: p.processedAt?.toISOString() ?? null,
  }));
}

export interface DonationOverview {
  /** Donasi lunas sungguhan 30 hari terakhir (bukan alert uji). */
  gross30d: number;
  count30d: number;
  /** Biaya platform (tarif berjenjang per paket, dikunci per donasi) dari donasi 30 hari. */
  fee30d: number;
  pendingPayouts: number;
  pendingPayoutAmount: number;
}

export async function getDonationOverview(now = new Date()): Promise<DonationOverview> {
  const since = new Date(now.getTime() - 30 * 86_400_000);
  const [donations, pending] = await Promise.all([
    prisma.donation.aggregate({ where: { status: "PAID", isTest: false, paidAt: { gte: since } }, _sum: { amount: true, platformFee: true }, _count: true }),
    prisma.payout.aggregate({ where: { status: "REQUESTED" }, _sum: { amount: true }, _count: true }),
  ]);
  const gross30d = donations._sum.amount ?? 0;
  return {
    gross30d,
    count30d: donations._count,
    fee30d: donations._sum.platformFee ?? 0,
    pendingPayouts: pending._count,
    pendingPayoutAmount: pending._sum.amount ?? 0,
  };
}

// ───────────────────────────── Pengaduan ─────────────────────────────

export interface AdminComplaintRow {
  id: string;
  createdAt: string;
  userName: string;
  userEmail: string;
  category: "WRONG_DETECTION" | "MISSED_SPAM" | "BUG" | "ACCOUNT_BILLING" | "OTHER";
  subject: string;
  message: string;
  link: string | null;
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED";
  adminReply: string | null;
  resolvedAt: string | null;
}

/** Antrean pengaduan: yang belum selesai lebih dulu, lalu yang terbaru. */
export async function getComplaints(take = 300): Promise<AdminComplaintRow[]> {
  const viewer = await requireAdmin();
  const rows = await prisma.complaint.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take,
    include: { user: { select: { name: true, email: true, googleId: true } } },
  });
  return rows.map((c) => {
    // Admin demo dipakai siapa saja: isi pengaduan akun asli (login Google) ikut disembunyikan.
    const hidden = isDemoAdmin(viewer.id) && c.user.googleId !== null;
    return {
      id: c.id,
      createdAt: c.createdAt.toISOString(),
      ...rowIdentity(c.user, viewer.id),
      category: c.category,
      subject: hidden ? "Disembunyikan" : c.subject,
      message: hidden ? "Isi pengaduan akun asli disembunyikan dari admin demo." : c.message,
      link: hidden ? null : c.link,
      status: c.status,
      adminReply: c.adminReply,
      resolvedAt: c.resolvedAt?.toISOString() ?? null,
    };
  });
}

/** Jumlah pengaduan yang belum selesai, untuk lencana di menu admin. */
export async function countOpenComplaints(): Promise<number> {
  return prisma.complaint.count({ where: { status: { not: "RESOLVED" } } });
}
