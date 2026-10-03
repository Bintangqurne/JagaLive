import { describe, expect, it } from "vitest";

import { parseSimMessageId, simMessageId } from "./ids";
import { formatDuration } from "./types";

describe("ID pesan simulasi", () => {
  it("round-trip antara simMessageId dan parseSimMessageId", () => {
    expect(parseSimMessageId(simMessageId(123456, 789))).toEqual({ seed: 123456, index: 789 });
  });

  it.each(["", "sim:1", "sim:a:1", "sim:1:-2", "yt:1:2", "sim:1:2:3", "sim:1:2 "])("menolak format tidak sah %j", (id) => {
    expect(parseSimMessageId(id)).toBeNull();
  });
});

describe("formatDuration", () => {
  it.each([
    [0, "00:00"],
    [59, "00:59"],
    [61, "01:01"],
    [3600, "1:00:00"],
    [3725, "1:02:05"],
    [-5, "00:00"],
    [12.9, "00:12"],
  ])("%s detik → %s", (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected);
  });
});