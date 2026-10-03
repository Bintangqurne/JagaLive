import { describe, expect, it } from "vitest";

import {
  DEFAULT_FILTER_VALUES,
  filterFormSchema,
  MAX_WORDS_PER_LIST,
  parseWordList,
  sampleChannels,
} from "./onboarding";

describe("parseWordList", () => {
  it("memecah per baris dan koma, memangkas spasi, membuang kosong", () => {
    expect(parseWordList(" kodepromo99, topupmurah \n\n jasa   joki ,")).toEqual(["kodepromo99", "topupmurah", "jasa joki"]);
  });

  it("membuang duplikat tanpa membedakan huruf besar/kecil (menjaga yang pertama)", () => {
    expect(parseWordList("Slot Inventory\nslot inventory\nSLOT INVENTORY")).toEqual(["Slot Inventory"]);
  });

  it("teks kosong menghasilkan daftar kosong", () => {
    expect(parseWordList("")).toEqual([]);
    expect(parseWordList(" \n , ")).toEqual([]);
  });
});

describe("filterFormSchema", () => {
  it("menerima nilai bawaan", () => {
    expect(filterFormSchema.safeParse(DEFAULT_FILTER_VALUES).success).toBe(true);
  });

  it("menolak sensitivitas dan preset yang tidak dikenal", () => {
    expect(filterFormSchema.safeParse({ ...DEFAULT_FILTER_VALUES, sensitivity: "PARANOID" }).success).toBe(false);
    expect(filterFormSchema.safeParse({ ...DEFAULT_FILTER_VALUES, policyPreset: "brutal" }).success).toBe(false);
  });

  it("menolak kata yang terlalu pendek atau terlalu panjang", () => {
    expect(filterFormSchema.safeParse({ ...DEFAULT_FILTER_VALUES, blacklist: "a" }).success).toBe(false);
    expect(filterFormSchema.safeParse({ ...DEFAULT_FILTER_VALUES, whitelist: "x".repeat(41) }).success).toBe(false);
  });

  it("menolak daftar yang melebihi batas jumlah", () => {
    const many = Array.from({ length: MAX_WORDS_PER_LIST + 1 }, (_, i) => `kata${i}`).join("\n");
    expect(filterFormSchema.safeParse({ ...DEFAULT_FILTER_VALUES, blacklist: many }).success).toBe(false);
    const ok = Array.from({ length: MAX_WORDS_PER_LIST }, (_, i) => `kata${i}`).join("\n");
    expect(filterFormSchema.safeParse({ ...DEFAULT_FILTER_VALUES, blacklist: ok }).success).toBe(true);
  });
});

describe("sampleChannels", () => {
  it("menghasilkan tiga channel dengan ID unik per pengguna", () => {
    const a = sampleChannels("usr_a", "Sari Nasution");
    const b = sampleChannels("usr_b", "Sari Nasution");
    expect(a).toHaveLength(3);
    expect(new Set(a.map((c) => c.youtubeChannelId)).size).toBe(3);
    expect(a.every((c, i) => c.youtubeChannelId !== b[i]!.youtubeChannelId)).toBe(true);
    expect(a[0]!.title).toBe("Sari Gaming");
  });

  it("tahan terhadap nama kosong atau berisi simbol", () => {
    expect(sampleChannels("usr_c", "   ")[0]!.title).toBe("Kreator Gaming");
    expect(sampleChannels("usr_d", "Ñandú!!")[0]!.handle).toMatch(/^@[a-z0-9]+gaming$/);
  });
});
