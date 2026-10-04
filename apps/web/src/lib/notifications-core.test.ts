import { describe, expect, it } from "vitest";

import {
  buildAdminNotifications,
  buildCreatorNotifications,
  finalizeNotifications,
  formatRelativeTime,
  MAX_NOTIFICATIONS,
  type CreatorFacts,
} from "./notifications-core";

const NOW = new Date("2026-10-05T12:00:00Z");
const ago = (ms: number) => new Date(NOW.getTime() - ms);
const MIN = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

const facts = (over: Partial<CreatorFacts> = {}, sub: Partial<CreatorFacts["subscription"]> = {}): CreatorFacts => ({
  subscription: {
    planName: "Pro",
    status: "ACTIVE",
    isFree: false,
    periodEnd: new Date(NOW.getTime() + 20 * DAY),
    lapsedAt: null,
    lapsedFromPlan: null,
    usedSeconds: 3600,
    totalSeconds: 100 * 3600,
    ...sub,
  },
  recentSessions: [],
  reviewedReports: [],
  ...over,
});

describe("formatRelativeTime", () => {
  it("memakai bahasa Indonesia sesuai selisih waktu", () => {
    expect(formatRelativeTime(ago(20_000), NOW)).toBe("baru saja");
    expect(formatRelativeTime(ago(5 * MIN), NOW)).toBe("5 menit lalu");
    expect(formatRelativeTime(ago(3 * HOUR), NOW)).toBe("3 jam lalu");
    expect(formatRelativeTime(ago(30 * HOUR), NOW)).toBe("kemarin");
    expect(formatRelativeTime(ago(4 * DAY), NOW)).toBe("4 hari lalu");
    expect(formatRelativeTime(ago(40 * DAY), NOW)).toMatch(/Agu|Ags/);
  });
});

describe("finalizeNotifications", () => {
  const draft = (id: string, at: Date) => ({ id, title: id, description: "", at, href: "/x" });

  it("terbaru di atas, membuang yang lebih dari 30 hari dan yang di masa depan", () => {
    const result = finalizeNotifications([draft("lama", ago(40 * DAY)), draft("a", ago(2 * HOUR)), draft("b", ago(1 * HOUR)), draft("masa-depan", new Date(NOW.getTime() + HOUR))], null, NOW);
    expect(result.map((n) => n.id)).toEqual(["b", "a"]);
  });

  it("status baca mengikuti penanda waktu; tanpa penanda semuanya belum dibaca", () => {
    const items = [draft("baru", ago(1 * HOUR)), draft("lama", ago(5 * HOUR))];
    expect(finalizeNotifications(items, null, NOW).map((n) => n.read)).toEqual([false, false]);
    expect(finalizeNotifications(items, ago(2 * HOUR), NOW).map((n) => n.read)).toEqual([false, true]);
    expect(finalizeNotifications(items, NOW, NOW).map((n) => n.read)).toEqual([true, true]);
  });

  it(`membatasi jumlah maksimal ${MAX_NOTIFICATIONS}`, () => {
    const many = Array.from({ length: 25 }, (_, i) => draft(`n${i}`, ago(i * MIN)));
    expect(finalizeNotifications(many, null, NOW)).toHaveLength(MAX_NOTIFICATIONS);
  });
});

describe("notifikasi kreator", () => {
  it("tanpa kejadian: kosong", () => {
    expect(buildCreatorNotifications(facts(), null, NOW)).toEqual([]);
  });

  it("sesi selesai dan laporan ditinjau memuat tautan yang benar", () => {
    const result = buildCreatorNotifications(
      facts({
        recentSessions: [{ id: "s1", title: "Mabar", endedAt: ago(HOUR), spamDeleted: 18, usersBanned: 2 }],
        reviewedReports: [{ id: "l1", message: "slot inventory aku penuh", status: "APPROVED", reviewedAt: ago(2 * HOUR) }],
      }),
      null,
      NOW,
    );
    expect(result.map((n) => n.href)).toEqual(["/dashboard/sessions/s1", "/dashboard/logs"]);
    expect(result[0]!.description).toContain("18 pesan dihapus");
    expect(result[1]!.title).toBe("Laporan salah deteksi disetujui");
  });

  it("kuota ≥ 80% memberi peringatan, 100% menyatakan habis, paket tanpa batas tidak pernah", () => {
    const low = buildCreatorNotifications(facts({}, { usedSeconds: 85 * 3600 }), null, NOW);
    expect(low[0]!.title).toBe("Kuota live tinggal 15%");
    const out = buildCreatorNotifications(facts({}, { usedSeconds: 100 * 3600 }), null, NOW);
    expect(out[0]!.title).toBe("Kuota jam live habis");
    expect(buildCreatorNotifications(facts({}, { totalSeconds: null, usedSeconds: 9999 * 3600 }), null, NOW)).toEqual([]);
  });

  it("paket menunggak, segera berakhir, dan turun ke Free", () => {
    const pastDue = buildCreatorNotifications(facts({}, { status: "PAST_DUE", periodEnd: ago(2 * DAY) }), null, NOW);
    expect(pastDue[0]!.id).toBe("plan:past-due");

    const ending = buildCreatorNotifications(facts({}, { periodEnd: new Date(NOW.getTime() + 2 * DAY) }), null, new Date(NOW.getTime() - 0));
    // Waktu kejadian = 3 hari sebelum berakhir (sudah lewat), jadi tampil.
    expect(ending[0]!.id).toBe("plan:ending");

    const lapsed = buildCreatorNotifications(facts({}, { isFree: true, planName: "Free", lapsedAt: ago(DAY), lapsedFromPlan: "Pro" }), null, NOW);
    expect(lapsed[0]!.title).toBe("Paket turun ke Free");
    expect(lapsed[0]!.description).toContain("Pro");
  });

  it("paket Free tidak pernah mendapat notifikasi menunggak/berakhir", () => {
    const result = buildCreatorNotifications(facts({}, { isFree: true, planName: "Free", status: "ACTIVE", periodEnd: new Date(NOW.getTime() + DAY) }), null, NOW);
    expect(result).toEqual([]);
  });

  it("pesan laporan panjang dipotong", () => {
    const long = "x".repeat(200);
    const [item] = buildCreatorNotifications(facts({ reviewedReports: [{ id: "l", message: long, status: "REJECTED", reviewedAt: ago(HOUR) }] }), null, NOW);
    expect(item!.description.length).toBeLessThan(120);
    expect(item!.title).toBe("Laporan salah deteksi ditolak");
  });
});

describe("notifikasi admin", () => {
  it("memuat antrean laporan, langganan menunggak, dan transaksi gagal; kosong bila tidak ada", () => {
    expect(
      buildAdminNotifications(
        { pendingReports: { count: 0, latestAt: null }, pastDue: { count: 0, latestPeriodEnd: null }, failedTransactions: { count: 0, latestAt: null } },
        null,
        NOW,
      ),
    ).toEqual([]);

    const result = buildAdminNotifications(
      {
        pendingReports: { count: 7, latestAt: ago(HOUR) },
        pastDue: { count: 1, latestPeriodEnd: ago(3 * DAY) },
        failedTransactions: { count: 2, latestAt: ago(5 * DAY) },
      },
      null,
      NOW,
    );
    expect(result.map((n) => n.href)).toEqual(["/admin/detection?tab=laporan", "/admin/users", "/admin/transactions"]);
    expect(result[0]!.title).toBe("7 laporan salah deteksi menunggu");
  });
});
