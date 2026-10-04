import { describe, expect, it } from "vitest";

import { computeBusinessMetrics, monthlyValue, type SubscriptionLike } from "./metrics";

const pro = { priceMonthly: 99_000, priceYearly: 990_000 };
const free = { priceMonthly: 0, priceYearly: 0 };
const sub = (over: Partial<SubscriptionLike>): SubscriptionLike => ({ status: "ACTIVE", billingCycle: "MONTHLY", ...pro, ...over });

describe("monthlyValue", () => {
  it("memakai harga bulanan untuk siklus bulanan", () => {
    expect(monthlyValue(sub({}))).toBe(99_000);
  });
  it("membagi harga tahunan dengan 12 (dibulatkan)", () => {
    expect(monthlyValue(sub({ billingCycle: "YEARLY" }))).toBe(82_500);
  });
});

describe("computeBusinessMetrics", () => {
  it("kosong -> semua nol tanpa pembagian dengan nol", () => {
    expect(computeBusinessMetrics([])).toEqual({ mrr: 0, payingCustomers: 0, churnRate: 0, arpu: 0 });
  });

  it("paket gratis tidak masuk MRR maupun churn", () => {
    const m = computeBusinessMetrics([sub(free), sub({ ...free, status: "CANCELED" })]);
    expect(m).toEqual({ mrr: 0, payingCustomers: 0, churnRate: 0, arpu: 0 });
  });

  it("MRR menjumlahkan pelanggan aktif dan trial, tahunan dibagi 12", () => {
    const m = computeBusinessMetrics([sub({}), sub({ status: "TRIAL" }), sub({ billingCycle: "YEARLY" })]);
    expect(m.mrr).toBe(99_000 + 99_000 + 82_500);
    expect(m.payingCustomers).toBe(3);
    expect(m.arpu).toBe(Math.round((99_000 + 99_000 + 82_500) / 3));
  });

  it("churn = (batal + menunggak) / (aktif + batal + menunggak)", () => {
    const m = computeBusinessMetrics([sub({}), sub({}), sub({ status: "CANCELED" }), sub({ status: "PAST_DUE" })]);
    expect(m.churnRate).toBe(50);
    expect(m.mrr).toBe(198_000); // yang batal/menunggak tidak ikut MRR
  });

  it("pelanggan yang baru turun ke Free (lapse) ikut dihitung sebagai churn", () => {
    const m = computeBusinessMetrics([sub({}), sub({}), sub({}), sub(free)], 1);
    expect(m.payingCustomers).toBe(3);
    expect(m.churnRate).toBe(25); // 1 dari (3 aktif + 1 lapse)
    expect(computeBusinessMetrics([], 2).churnRate).toBe(100);
  });

  it("churn dibulatkan satu desimal", () => {
    const m = computeBusinessMetrics([sub({}), sub({}), sub({ status: "CANCELED" })]);
    expect(m.churnRate).toBe(33.3);
  });
});
