import { describe, expect, it } from "vitest";

import { parsePeriod, periodStart } from "./period";

describe("parsePeriod", () => {
  it("menerima day/month/all, selain itu bulan ini", () => {
    expect(parsePeriod("day")).toBe("day");
    expect(parsePeriod("all")).toBe("all");
    expect(parsePeriod("year")).toBe("month");
    expect(parsePeriod(null)).toBe("month");
    expect(parsePeriod(undefined)).toBe("month");
  });
});

describe("periodStart (WIB, UTC+7)", () => {
  it("all tidak punya batas awal", () => {
    expect(periodStart("all")).toBeNull();
  });

  it("awal hari = 00:00 WIB (17:00 UTC hari sebelumnya)", () => {
    // 16 Nov 2026 10:00 UTC = 17:00 WIB (16 Nov) → awal hari 15 Nov 17:00 UTC
    expect(periodStart("day", new Date("2026-11-16T10:00:00Z"))?.toISOString()).toBe("2026-11-15T17:00:00.000Z");
  });

  it("sudah lewat tengah malam WIB tetapi masih hari sebelumnya di UTC", () => {
    // 16 Nov 2026 18:00 UTC = 17 Nov 01:00 WIB → hari WIB = 17 Nov → mulai 16 Nov 17:00 UTC
    expect(periodStart("day", new Date("2026-11-16T18:00:00Z"))?.toISOString()).toBe("2026-11-16T17:00:00.000Z");
  });

  it("awal bulan = tanggal 1 pukul 00:00 WIB", () => {
    expect(periodStart("month", new Date("2026-11-16T10:00:00Z"))?.toISOString()).toBe("2026-10-31T17:00:00.000Z");
    // 30 Nov 20:00 UTC = 1 Des 03:00 WIB → bulan WIB = Desember
    expect(periodStart("month", new Date("2026-11-30T20:00:00Z"))?.toISOString()).toBe("2026-11-30T17:00:00.000Z");
  });
});
