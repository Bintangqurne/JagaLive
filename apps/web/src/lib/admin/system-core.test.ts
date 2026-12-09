import { describe, expect, it } from "vitest";

import { hourlySeries } from "./system-core";

describe("hourlySeries", () => {
  const now = new Date("2026-11-29T15:20:00Z"); // 22.20 WIB

  it("menghasilkan 24 jam terakhir dalam WIB", () => {
    const points = hourlySeries([], now);
    expect(points).toHaveLength(24);
    expect(points[0]!.label).toBe("23.00");
    expect(points[23]!.label).toBe("22.00");
  });

  it("menghitung per jam dan mengabaikan yang di luar rentang", () => {
    const points = hourlySeries([new Date("2026-11-29T15:01:00Z"), new Date("2026-11-29T15:19:00Z"), new Date("2026-11-29T13:30:00Z"), new Date("2026-11-27T00:00:00Z")], now);
    expect(points[23]!.count).toBe(2);
    expect(points[21]!.count).toBe(1);
    expect(points.reduce((n, p) => n + p.count, 0)).toBe(3);
  });
});
