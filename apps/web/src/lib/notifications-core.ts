/**
 * Penyusun notifikasi (murni, tanpa database). Notifikasi tidak disimpan: ia DITURUNKAN dari kejadian nyata
 * (sesi selesai, kuota, status paket, laporan ditinjau, antrean admin). Status "sudah dibaca" cukup satu
 * penanda waktu per pengguna (`notificationsSeenAt`): notifikasi dengan waktu kejadian sesudahnya belum dibaca.
 */

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  /** Waktu kejadian. */
  at: Date;
  href: string;
  read: boolean;
}

const DAY_MS = 86_400_000;
/** Kejadian yang lebih lama dari ini tidak ditampilkan. */
export const NOTIFICATION_WINDOW_DAYS = 30;
export const MAX_NOTIFICATIONS = 10;

/** "baru saja", "5 menit lalu", "3 jam lalu", "kemarin", "4 hari lalu", atau tanggal. */
export function formatRelativeTime(at: Date, now: Date): string {
  const seconds = Math.round((now.getTime() - at.getTime()) / 1000);
  if (seconds < 0) return "akan datang";
  if (seconds < 60) return "baru saja";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "kemarin";
  if (days < 14) return `${days} hari lalu`;
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", timeZone: "Asia/Jakarta" }).format(at);
}

type Draft = Omit<NotificationItem, "read">;

/** Urutkan terbaru dulu, buang yang terlalu lama, batasi jumlah, lalu tandai status baca. */
export function finalizeNotifications(drafts: Draft[], seenAt: Date | null, now: Date): NotificationItem[] {
  const cutoff = now.getTime() - NOTIFICATION_WINDOW_DAYS * DAY_MS;
  return drafts
    .filter((n) => n.at.getTime() >= cutoff && n.at.getTime() <= now.getTime())
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, MAX_NOTIFICATIONS)
    .map((n) => ({ ...n, read: seenAt !== null && n.at.getTime() <= seenAt.getTime() }));
}

// ───────────────────────────── Kreator ─────────────────────────────

export interface CreatorFacts {
  subscription: {
    planName: string;
    status: "TRIAL" | "ACTIVE" | "PAST_DUE" | "CANCELED";
    isFree: boolean;
    periodEnd: Date;
    lapsedAt: Date | null;
    lapsedFromPlan: string | null;
    usedSeconds: number;
    /** null = tanpa batas */
    totalSeconds: number | null;
  };
  recentSessions: { id: string; title: string; endedAt: Date; spamDeleted: number; usersBanned: number }[];
  reviewedReports: { id: string; message: string; status: "APPROVED" | "REJECTED"; reviewedAt: Date }[];
}

export function buildCreatorNotifications(facts: CreatorFacts, seenAt: Date | null, now: Date): NotificationItem[] {
  const drafts: Draft[] = [];
  const { subscription: sub } = facts;
  const latestEnd = facts.recentSessions[0]?.endedAt ?? now;

  for (const s of facts.recentSessions) {
    drafts.push({
      id: `session:${s.id}`,
      title: "Sesi live selesai",
      description: `${s.title}: ${s.spamDeleted} pesan dihapus, ${s.usersBanned} akun di-ban.`,
      at: s.endedAt,
      href: `/dashboard/sessions/${s.id}`,
    });
  }

  for (const r of facts.reviewedReports) {
    const preview = r.message.length > 60 ? `${r.message.slice(0, 57)}…` : r.message;
    drafts.push({
      id: `report:${r.id}`,
      title: r.status === "APPROVED" ? "Laporan salah deteksi disetujui" : "Laporan salah deteksi ditolak",
      description: r.status === "APPROVED" ? `“${preview}” dinyatakan bukan spam. Terima kasih sudah melapor.` : `“${preview}” tetap dianggap spam oleh tim kami.`,
      at: r.reviewedAt,
      href: "/dashboard/logs",
    });
  }

  if (sub.totalSeconds !== null && sub.totalSeconds > 0) {
    const used = sub.usedSeconds / sub.totalSeconds;
    if (used >= 1) {
      drafts.push({
        id: "quota:exhausted",
        title: "Kuota jam live habis",
        description: `Pemantauan berhenti sampai periode berikutnya. Naikkan paket ${sub.planName} untuk melanjutkan.`,
        at: latestEnd,
        href: "/dashboard/billing",
      });
    } else if (used >= 0.8) {
      drafts.push({
        id: "quota:low",
        title: `Kuota live tinggal ${Math.max(0, Math.round((1 - used) * 100))}%`,
        description: "Kuota jam live bulan ini hampir habis.",
        at: latestEnd,
        href: "/dashboard/billing",
      });
    }
  }

  if (!sub.isFree && sub.status === "PAST_DUE") {
    drafts.push({
      id: "plan:past-due",
      title: "Paket menunggak",
      description: `Periode paket ${sub.planName} sudah berakhir. Perpanjang sebelum turun ke Free.`,
      at: sub.periodEnd,
      href: "/dashboard/billing",
    });
  } else if (!sub.isFree && sub.status !== "CANCELED" && sub.periodEnd.getTime() > now.getTime() && sub.periodEnd.getTime() - now.getTime() <= 3 * DAY_MS) {
    drafts.push({
      id: "plan:ending",
      title: "Paket segera berakhir",
      description: `Paket ${sub.planName} berakhir ${new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", timeZone: "Asia/Jakarta" }).format(sub.periodEnd)}. Perpanjang agar tidak menunggak.`,
      at: new Date(sub.periodEnd.getTime() - 3 * DAY_MS),
      href: "/dashboard/billing",
    });
  }

  if (sub.lapsedAt && sub.lapsedFromPlan) {
    drafts.push({
      id: "plan:lapsed",
      title: "Paket turun ke Free",
      description: `Paket ${sub.lapsedFromPlan} berakhir tanpa perpanjangan. Fitur ${sub.lapsedFromPlan} tidak lagi aktif.`,
      at: sub.lapsedAt,
      href: "/dashboard/billing",
    });
  }

  return finalizeNotifications(drafts, seenAt, now);
}

// ───────────────────────────── Admin ─────────────────────────────

export interface AdminFacts {
  pendingReports: { count: number; latestAt: Date | null };
  pastDue: { count: number; latestPeriodEnd: Date | null };
  failedTransactions: { count: number; latestAt: Date | null };
}

export function buildAdminNotifications(facts: AdminFacts, seenAt: Date | null, now: Date): NotificationItem[] {
  const drafts: Draft[] = [];
  if (facts.pendingReports.count > 0 && facts.pendingReports.latestAt) {
    drafts.push({
      id: "admin:reports",
      title: `${facts.pendingReports.count} laporan salah deteksi menunggu`,
      description: "Tinjau laporan kreator dan buat aturan pengecualian bila perlu.",
      at: facts.pendingReports.latestAt,
      href: "/admin/detection?tab=laporan",
    });
  }
  if (facts.pastDue.count > 0 && facts.pastDue.latestPeriodEnd) {
    drafts.push({
      id: "admin:past-due",
      title: `${facts.pastDue.count} langganan menunggak`,
      description: "Pelanggan berbayar yang periodenya sudah lewat dan masih dalam masa tenggang.",
      at: facts.pastDue.latestPeriodEnd,
      href: "/admin/users",
    });
  }
  if (facts.failedTransactions.count > 0 && facts.failedTransactions.latestAt) {
    drafts.push({
      id: "admin:failed-tx",
      title: `${facts.failedTransactions.count} transaksi gagal`,
      description: "Pembayaran yang gagal dalam 30 hari terakhir.",
      at: facts.failedTransactions.latestAt,
      href: "/admin/transactions",
    });
  }
  return finalizeNotifications(drafts, seenAt, now);
}
