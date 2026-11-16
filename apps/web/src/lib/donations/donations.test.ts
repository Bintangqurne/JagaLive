import { DEFAULT_GLOBAL_RULES } from "@jagalive/detection";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { generateDonationOrderId, generateOverlayToken, slugFromName } from "./ids";
import { createDonationSchema, donationPageSchema, slugSchema } from "./schemas";

const prismaMock = vi.hoisted(() => ({
  channel: { findFirst: vi.fn() },
  subscription: { findUnique: vi.fn() },
}));
vi.mock("@jagalive/db", () => ({ prisma: prismaMock }));
vi.mock("@/lib/detection/rules-store", () => ({ getActiveRules: async () => DEFAULT_GLOBAL_RULES }));

import { moderateDonation } from "./moderate";

describe("slug", () => {
  it("menerima slug sah dan menormalkan huruf besar", () => {
    expect(slugSchema.parse("Raka-Plays")).toBe("raka-plays");
    expect(slugSchema.safeParse("abc").success).toBe(true);
  });

  it("menolak terlalu pendek/panjang, karakter aneh, tanda hubung di tepi, dan kata terlarang", () => {
    for (const bad of ["ab", "a".repeat(31), "raka_plays", "-raka", "raka-", "raka plays", "admin", "api", "login"]) {
      expect(slugSchema.safeParse(bad).success, bad).toBe(false);
    }
  });

  it("slugFromName membuat slug dari nama", () => {
    expect(slugFromName("Raka Pratama")).toBe("raka-pratama");
    expect(slugFromName("  Dewi_Çantik!! ")).toBe("dewi-cantik");
    expect(slugFromName("😀😀")).toBe("");
  });
});

describe("id", () => {
  it("nomor order donasi berawalan DN- dan acak", () => {
    const a = generateDonationOrderId(new Date("2026-11-16T10:00:00Z"));
    expect(a).toMatch(/^DN-20261116-[0-9A-F]{10}$/);
    expect(generateDonationOrderId()).not.toBe(generateDonationOrderId());
  });

  it("token overlay cukup panjang dan unik", () => {
    expect(generateOverlayToken()).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(generateOverlayToken()).not.toBe(generateOverlayToken());
  });
});

describe("createDonationSchema", () => {
  const base = { slug: "raka", donorName: "Budi", donorEmail: "", amount: 10_000, message: "semangat" };

  it("menerima donasi sah (email boleh kosong)", () => {
    expect(createDonationSchema.safeParse(base).success).toBe(true);
    expect(createDonationSchema.safeParse({ ...base, donorEmail: "budi@example.com" }).success).toBe(true);
  });

  it("menolak nominal di bawah lantai/di atas batas, pecahan, dan email buruk", () => {
    expect(createDonationSchema.safeParse({ ...base, amount: 500 }).success).toBe(false);
    expect(createDonationSchema.safeParse({ ...base, amount: 10_000_001 }).success).toBe(false);
    expect(createDonationSchema.safeParse({ ...base, amount: 10_000.5 }).success).toBe(false);
    expect(createDonationSchema.safeParse({ ...base, amount: Number.NaN }).success).toBe(false);
    expect(createDonationSchema.safeParse({ ...base, donorEmail: "bukan-email" }).success).toBe(false);
  });

  it("menolak nama kosong dan pesan terlalu panjang", () => {
    expect(createDonationSchema.safeParse({ ...base, donorName: "  " }).success).toBe(false);
    expect(createDonationSchema.safeParse({ ...base, message: "x".repeat(256) }).success).toBe(false);
  });
});

describe("donationPageSchema", () => {
  const base = { slug: "raka", displayName: "Raka", bio: "", minAmount: 5000, isActive: true, ttsEnabled: true, ttsMinAmount: 10_000, alertMinAmount: 0, alertDurationSec: 8 };

  it("menerima pengaturan sah dan menolak durasi/minimal di luar batas", () => {
    expect(donationPageSchema.safeParse(base).success).toBe(true);
    expect(donationPageSchema.safeParse({ ...base, alertDurationSec: 2 }).success).toBe(false);
    expect(donationPageSchema.safeParse({ ...base, alertDurationSec: 31 }).success).toBe(false);
    expect(donationPageSchema.safeParse({ ...base, minAmount: 100 }).success).toBe(false);
  });
});

describe("moderateDonation", () => {
  beforeEach(() => {
    prismaMock.channel.findFirst.mockResolvedValue({ settings: { sensitivity: "NORMAL" }, wordLists: [] });
    prismaMock.subscription.findUnique.mockResolvedValue({ plan: { aiDetection: false } });
  });

  it("pesan wajar tidak disembunyikan", async () => {
    expect(await moderateDonation("u1", "Budi", "Semangat terus kak, videonya seru banget!")).toEqual({ messageHidden: false, nameHidden: false, reason: null });
  });

  it("pesan promosi judol disembunyikan beserta alasannya", async () => {
    const result = await moderateDonation("u1", "Budi", "S L O T gacor hari ini wd 50jt langsung cair daftar di bit . ly/rajaslot88");
    expect(result.messageHidden).toBe(true);
    expect(result.reason).toMatch(/^Pesan:/);
  });

  it("tautan apa pun di pesan donasi dicurigai", async () => {
    expect((await moderateDonation("u1", "Budi", "cek https://contoh-situs.xyz sekarang")).messageHidden).toBe(true);
  });

  it("nama donatur yang berisi promosi disamarkan, pesan wajar tetap tampil", async () => {
    const result = await moderateDonation("u1", "GACOR88 slot gacor wd 50jt", "terima kasih kak");
    expect(result.nameHidden).toBe(true);
    expect(result.messageHidden).toBe(false);
    expect(result.reason).toMatch(/Nama:/);
  });

  it("daftar kata hitam channel ikut berlaku, daftar putih mengecualikan", async () => {
    prismaMock.channel.findFirst.mockResolvedValue({ settings: null, wordLists: [{ type: "BLACKLIST", word: "kata-terlarang-kreator" }] });
    expect((await moderateDonation("u1", "Budi", "ini kata-terlarang-kreator ya")).messageHidden).toBe(true);
  });

  it("pesan kosong tidak pernah disembunyikan", async () => {
    expect((await moderateDonation("u1", "Budi", "  ")).messageHidden).toBe(false);
  });
});
