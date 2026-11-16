import { describe, expect, it } from "vitest";

import { computeBalance, MIN_PAYOUT, PAYOUT_FEE, PLATFORM_FEE_PERCENT } from "./balance";
import { maskDestination, payoutRequestSchema } from "./payout-schemas";

describe("computeBalance", () => {
  it("memotong biaya platform 5% dari donasi", () => {
    const b = computeBalance(400_000, 0, 0);
    expect(PLATFORM_FEE_PERCENT).toBe(5);
    expect(b).toMatchObject({ gross: 400_000, platformFee: 20_000, net: 380_000, available: 380_000 });
  });

  it("penarikan diproses dan dicairkan mengurangi saldo tersedia", () => {
    expect(computeBalance(400_000, 100_000, 50_000).available).toBe(230_000);
  });

  it("saldo tidak pernah negatif", () => {
    expect(computeBalance(10_000, 500_000, 0).available).toBe(0);
  });

  it("pembulatan biaya ke rupiah terdekat", () => {
    expect(computeBalance(1_010, 0, 0).platformFee).toBe(51); // 50,5 → 51
    expect(computeBalance(0, 0, 0).available).toBe(0);
  });

  it("konstanta wajar", () => {
    expect(MIN_PAYOUT).toBeGreaterThan(PAYOUT_FEE);
  });
});

describe("payoutRequestSchema", () => {
  const base = { provider: "BCA", accountName: "Raka Pratama", accountNumber: "1234567890", amount: 100_000 };

  it("menerima permintaan sah", () => {
    expect(payoutRequestSchema.safeParse(base).success).toBe(true);
  });

  it("menolak bank tak dikenal, nomor bukan angka, terlalu pendek, dan nominal di bawah minimal", () => {
    expect(payoutRequestSchema.safeParse({ ...base, provider: "BankAbal" }).success).toBe(false);
    expect(payoutRequestSchema.safeParse({ ...base, accountNumber: "12-34-56" }).success).toBe(false);
    expect(payoutRequestSchema.safeParse({ ...base, accountNumber: "1234" }).success).toBe(false);
    expect(payoutRequestSchema.safeParse({ ...base, amount: MIN_PAYOUT - 1 }).success).toBe(false);
    expect(payoutRequestSchema.safeParse({ ...base, amount: 100_000.5 }).success).toBe(false);
  });

  it("tujuan hanya menyimpan 4 digit terakhir", () => {
    const masked = maskDestination("BCA", "Raka", "1234567890");
    expect(masked).toBe("BCA ••••7890 a.n. Raka");
    expect(masked).not.toContain("123456");
  });
});
