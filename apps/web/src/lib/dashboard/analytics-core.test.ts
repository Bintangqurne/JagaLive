import { describe, expect, it } from "vitest";

import { aggregateAnalytics, buildLogsCsv, csvCell, wibHour, type AnalyticsLog } from "./analytics-core";

const NOW = new Date("2026-10-05T12:00:00Z"); // 19.00 WIB
const log = (over: Partial<AnalyticsLog> & { createdAt: Date }): AnalyticsLog => ({
  sessionId: "s1",
  authorName: "Bot A",
  layer: "KEYWORD",
  rule: "gacor",
  action: "DELETE",
  undone: false,
  fpStatus: "NONE",
  ...over,
});

describe("wibHour", () => {
  it("mengubah UTC ke jam WIB (UTC+7)", () => {
    expect(wibHour(new Date("2026-10-05T12:00:00Z"))).toBe(19);
    expect(wibHour(new Date("2026-10-05T17:30:00Z"))).toBe(0); // 00.30 WIB hari berikutnya
    expect(wibHour(new Date("2026-10-05T16:59:00Z"))).toBe(23);
  });
});

describe("aggregateAnalytics", () => {
  it("kosong: semua nol, 30 hari dan 24 jam tetap ada", () => {
    const data = aggregateAnalytics([], NOW);
    expect(data.totals).toEqual({ detected: 0, removed: 0, sessions: 0, reported: 0, reportRate: 0 });
    expect(data.daily).toHaveLength(30);
    expect(data.hours).toHaveLength(24);
    expect(data.peakHour).toBeNull();
  });

  it("menghitung total, dihapus (bukan FLAG/undo), sesi, dan laporan", () => {
    const logs = [
      log({ createdAt: new Date("2026-10-05T10:00:00Z") }),
      log({ createdAt: new Date("2026-10-05T10:05:00Z"), action: "BAN" }),
      log({ createdAt: new Date("2026-10-05T10:06:00Z"), action: "FLAG" }),
      log({ createdAt: new Date("2026-10-05T10:07:00Z"), undone: true, fpStatus: "PENDING" }),
      log({ createdAt: new Date("2026-10-04T10:07:00Z"), sessionId: "s2" }),
    ];
    const data = aggregateAnalytics(logs, NOW);
    expect(data.totals).toEqual({ detected: 5, removed: 3, sessions: 2, reported: 1, reportRate: 20 });
  });

  it("membuang log di luar 30 hari dan di masa depan", () => {
    const logs = [log({ createdAt: new Date("2026-08-01T00:00:00Z") }), log({ createdAt: new Date("2026-10-06T00:00:00Z") }), log({ createdAt: new Date("2026-10-05T11:00:00Z") })];
    expect(aggregateAnalytics(logs, NOW).totals.detected).toBe(1);
  });

  it("jam rawan memakai WIB dan menunjuk jam puncak", () => {
    const logs = [
      ...Array.from({ length: 4 }, (_, i) => log({ createdAt: new Date(`2026-10-04T14:0${i}:00Z`) })), // 21.xx WIB
      log({ createdAt: new Date("2026-10-04T03:00:00Z") }), // 10.00 WIB
    ];
    const data = aggregateAnalytics(logs, NOW);
    expect(data.peakHour).toEqual({ hour: 21, count: 4 });
    expect(data.hours[10]!.count).toBe(1);
  });

  it("pengelompokan harian menurut tanggal WIB dan jenis tindakan", () => {
    const logs = [
      log({ createdAt: new Date("2026-10-04T18:30:00Z"), action: "TIMEOUT" }), // 01.30 WIB tanggal 5
      log({ createdAt: new Date("2026-10-04T10:00:00Z"), action: "DELETE" }), // tanggal 4
    ];
    const data = aggregateAnalytics(logs, NOW);
    const d5 = data.daily.find((d) => d.date === "2026-10-05")!;
    const d4 = data.daily.find((d) => d.date === "2026-10-04")!;
    expect(d5.TIMEOUT).toBe(1);
    expect(d4.DELETE).toBe(1);
  });

  it("pola, layer, dan pelaku diurutkan dari yang terbanyak", () => {
    const logs = [
      ...Array.from({ length: 3 }, () => log({ createdAt: new Date("2026-10-05T10:00:00Z"), rule: "gacor", authorName: "A" })),
      log({ createdAt: new Date("2026-10-05T10:00:00Z"), rule: "maxwin", layer: "REGEX", authorName: "B" }),
    ];
    const data = aggregateAnalytics(logs, NOW);
    expect(data.patterns[0]).toEqual({ pattern: "gacor", layer: "KEYWORD", count: 3 });
    expect(data.layers.map((l) => l.layer)).toEqual(["KEYWORD", "REGEX"]);
    expect(data.offenders[0]).toEqual({ authorName: "A", count: 3 });
  });
});

describe("CSV", () => {
  it("mengutip koma, tanda kutip, dan baris baru", () => {
    expect(csvCell('halo, "dunia"')).toBe('"halo, ""dunia"""');
    expect(csvCell("baris\nbaru")).toBe('"baris\nbaru"');
    expect(csvCell(null)).toBe("");
  });

  it("menetralkan formula spreadsheet (=, +, -, @)", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell("+62812")).toBe("'+62812");
    expect(csvCell("@admin")).toBe("'@admin");
    expect(csvCell("-1")).toBe("'-1");
  });

  it("menghasilkan BOM, header, dan baris CRLF", () => {
    const csv = buildLogsCsv([
      {
        createdAt: new Date("2026-10-05T10:00:00Z"),
        sessionTitle: "Mabar",
        authorName: "ZEUS GACOR",
        message: "slot gacor, wd cepat",
        layer: "KEYWORD",
        rule: "gacor",
        score: 0.9,
        action: "DELETE",
        undone: false,
        fpStatus: "NONE",
      },
    ]);
    expect(csv.startsWith("﻿Waktu (UTC),Sesi,Pengirim,Pesan,Layer,Aturan,Skor,Tindakan,Dibatalkan,Laporan salah deteksi\r\n")).toBe(true);
    expect(csv).toContain('2026-10-05T10:00:00.000Z,Mabar,ZEUS GACOR,"slot gacor, wd cepat",KEYWORD,gacor,0.90,DELETE,tidak,NONE\r\n');
  });
});
