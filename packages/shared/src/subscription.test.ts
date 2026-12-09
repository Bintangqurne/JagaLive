import { describe, expect, it } from "vitest";

import { addMonths, daysLeft, dueQuotaReset, GRACE_DAYS, graceDaysLeft, paidPeriod, resolveSubscription, type SubscriptionSnapshot } from "./subscription";

const d = (iso: string) => new Date(iso);
const paid = (over: Partial<SubscriptionSnapshot>): SubscriptionSnapshot => ({
  status: "ACTIVE",
  isFree: false,
  currentPeriodEnd: d("2026-10-10T00:00:00Z"),
  ...over,
});
const free = (over: Partial<SubscriptionSnapshot> = {}): SubscriptionSnapshot => paid({ isFree: true, ...over });

describe("addMonths", () => {
  it("menambah bulan kalender", () => {
    expect(addMonths(d("2026-10-10T00:00:00Z"), 1).toISOString()).toBe("2026-11-10T00:00:00.000Z");
    expect(addMonths(d("2026-12-15T00:00:00Z"), 2).toISOString()).toBe("2027-02-15T00:00:00.000Z");
  });
  it("memangkas ke akhir bulan bila tanggalnya tidak ada", () => {
    expect(addMonths(d("2026-01-31T00:00:00Z"), 1).toISOString()).toBe("2026-02-28T00:00:00.000Z");
  });
});

describe("resolveSubscription", () => {
  it("tidak berubah selama periode masih berjalan", () => {
    expect(resolveSubscription(paid({}), d("2026-10-09T23:59:59Z"))).toEqual({ kind: "none" });
    expect(resolveSubscription(free(), d("2026-10-01T00:00:00Z"))).toEqual({ kind: "none" });
  });

  it("Free: bergulir ke periode berikutnya dan batasnya tetap sejajar", () => {
    const change = resolveSubscription(free(), d("2026-10-12T00:00:00Z"));
    expect(change).toEqual({ kind: "roll-free", periodStart: d("2026-10-10T00:00:00Z"), periodEnd: d("2026-11-10T00:00:00Z") });
  });

  it("Free: bila lama tidak dibuka, melompat beberapa periode sekaligus", () => {
    const change = resolveSubscription(free(), d("2027-01-15T00:00:00Z"));
    expect(change).toEqual({ kind: "roll-free", periodStart: d("2027-01-10T00:00:00Z"), periodEnd: d("2027-02-10T00:00:00Z") });
  });

  it("berbayar aktif yang lewat periode masuk masa tenggang (PAST_DUE)", () => {
    expect(resolveSubscription(paid({}), d("2026-10-11T00:00:00Z"))).toEqual({ kind: "past-due" });
    expect(resolveSubscription(paid({ status: "TRIAL" }), d("2026-10-11T00:00:00Z"))).toEqual({ kind: "past-due" });
  });

  it("PAST_DUE tetap bertahan sampai masa tenggang habis", () => {
    const sub = paid({ status: "PAST_DUE" });
    expect(resolveSubscription(sub, d("2026-10-16T23:59:59Z"))).toEqual({ kind: "none" });
  });

  it(`turun ke Free setelah ${GRACE_DAYS} hari masa tenggang`, () => {
    const now = d("2026-10-17T00:00:00Z");
    expect(resolveSubscription(paid({ status: "PAST_DUE" }), now)).toEqual({
      kind: "lapse",
      lapsedAt: now,
      periodStart: now,
      periodEnd: d("2026-11-17T00:00:00Z"),
    });
  });

  it("aktif yang baru dibuka setelah masa tenggang langsung turun ke Free", () => {
    expect(resolveSubscription(paid({}), d("2026-12-01T00:00:00Z")).kind).toBe("lapse");
  });

  it("yang dibatalkan turun ke Free begitu periodenya habis", () => {
    expect(resolveSubscription(paid({ status: "CANCELED" }), d("2026-10-11T00:00:00Z")).kind).toBe("lapse");
    expect(resolveSubscription(paid({ status: "CANCELED" }), d("2026-10-09T00:00:00Z")).kind).toBe("none");
  });
});

describe("graceDaysLeft", () => {
  it("menghitung hari tersisa dan tidak pernah negatif", () => {
    expect(graceDaysLeft(d("2026-10-10T00:00:00Z"), d("2026-10-11T00:00:00Z"))).toBe(6);
    expect(graceDaysLeft(d("2026-10-10T00:00:00Z"), d("2026-11-30T00:00:00Z"))).toBe(0);
  });
});

describe("paidPeriod", () => {
  const now = d("2026-11-29T00:00:00Z");
  const current = { samePlan: true, status: "ACTIVE" as const, start: d("2026-11-16T00:00:00Z"), end: d("2026-12-16T00:00:00Z") };

  it("perpanjangan paket yang sama menambah dari akhir periode berjalan", () => {
    expect(paidPeriod({ current, cycle: "MONTHLY" }, now)).toEqual({ start: current.start, end: d("2027-01-16T00:00:00Z") });
    expect(paidPeriod({ current, cycle: "YEARLY" }, now).end).toEqual(d("2027-12-16T00:00:00Z"));
  });

  it("paket lain, periode lewat, atau belum berlangganan mulai dari sekarang", () => {
    const fresh = { start: now, end: d("2026-12-29T00:00:00Z") };
    expect(paidPeriod({ current: { ...current, samePlan: false }, cycle: "MONTHLY" }, now)).toEqual(fresh);
    expect(paidPeriod({ current: { ...current, status: "PAST_DUE", end: d("2026-11-25T00:00:00Z") }, cycle: "MONTHLY" }, now)).toEqual(fresh);
    expect(paidPeriod({ current: null, cycle: "MONTHLY" }, now)).toEqual(fresh);
  });
});

describe("dueQuotaReset", () => {
  const yearly = { quotaResetAt: null, periodStart: d("2026-01-10T00:00:00Z"), periodEnd: d("2027-01-10T00:00:00Z") };

  it("paket tahunan direset tiap bulan", () => {
    expect(dueQuotaReset(yearly, d("2026-02-09T00:00:00Z"))).toBeNull();
    expect(dueQuotaReset(yearly, d("2026-02-10T00:00:00Z"))).toEqual(d("2026-03-10T00:00:00Z"));
    expect(dueQuotaReset(yearly, d("2026-06-15T00:00:00Z"))).toEqual(d("2026-07-10T00:00:00Z"));
    expect(dueQuotaReset({ ...yearly, quotaResetAt: d("2026-03-10T00:00:00Z") }, d("2026-03-01T00:00:00Z"))).toBeNull();
  });

  it("tidak mereset setelah periode berakhir (masa tenggang)", () => {
    expect(dueQuotaReset(yearly, d("2027-01-11T00:00:00Z"))).toBeNull();
    expect(dueQuotaReset({ ...yearly, periodEnd: d("2026-02-10T00:00:00Z") }, d("2026-02-12T00:00:00Z"))).toBeNull();
  });
});

describe("daysLeft", () => {
  it("dibulatkan ke atas dan tidak negatif", () => {
    expect(daysLeft(d("2026-12-16T00:00:00Z"), d("2026-11-29T12:00:00Z"))).toBe(17);
    expect(daysLeft(d("2026-11-01T00:00:00Z"), d("2026-11-29T00:00:00Z"))).toBe(0);
  });
});
