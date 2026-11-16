import { describe, expect, it } from "vitest";

import { donationSpeech, terbilang } from "./terbilang";

describe("terbilang", () => {
  it.each([
    [0, "nol"],
    [1, "satu"],
    [10, "sepuluh"],
    [11, "sebelas"],
    [12, "dua belas"],
    [19, "sembilan belas"],
    [20, "dua puluh"],
    [21, "dua puluh satu"],
    [100, "seratus"],
    [101, "seratus satu"],
    [115, "seratus lima belas"],
    [250, "dua ratus lima puluh"],
    [1_000, "seribu"],
    [1_500, "seribu lima ratus"],
    [5_000, "lima ribu"],
    [10_000, "sepuluh ribu"],
    [11_000, "sebelas ribu"],
    [25_000, "dua puluh lima ribu"],
    [100_000, "seratus ribu"],
    [150_500, "seratus lima puluh ribu lima ratus"],
    [1_000_000, "satu juta"],
    [1_500_000, "satu juta lima ratus ribu"],
    [10_000_000, "sepuluh juta"],
    [2_000_000_000, "dua miliar"],
  ])("%d → %s", (n, expected) => {
    expect(terbilang(n)).toBe(expected);
  });

  it("membulatkan ke bawah dan menangani nilai tak wajar", () => {
    expect(terbilang(25_000.9)).toBe("dua puluh lima ribu");
    expect(terbilang(-5)).toBe("minus lima");
    expect(terbilang(Number.NaN)).toBe("");
  });
});

describe("donationSpeech", () => {
  it("menyebut nominal dengan kata, lalu pesannya", () => {
    expect(donationSpeech("Budi", 25_000, "Semangat kak!")).toBe("Budi memberi dua puluh lima ribu rupiah. Semangat kak!");
  });

  it("tanpa pesan hanya menyebut nama dan nominal", () => {
    expect(donationSpeech("Seseorang", 50_000, null)).toBe("Seseorang memberi lima puluh ribu rupiah.");
  });
});
