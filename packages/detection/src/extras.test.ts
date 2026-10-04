import { describe, expect, it } from "vitest";

import { analyze } from "./analyze";
import { analyzeWithClassifier } from "./classifier";
import { EMERGENCY_DURATION_MS, EMERGENCY_TRIGGER, EmergencyMonitor } from "./emergency";
import { FloodTracker } from "./flood";
import { heuristicClassifier } from "./heuristic-classifier";
import type { Classifier } from "./types";

const normal = (message: string, authorName?: string, sensitivity: "RELAXED" | "NORMAL" | "STRICT" = "NORMAL") =>
  analyze(message, { sensitivity, authorName });

describe("nama akun", () => {
  // Nama dengan bukti KUAT. Nama dengan satu kata ambigu saja (mis. "Gacor Gaming") sengaja tidak ditandai
  // sendirian karena bisa jadi penonton asli; ia hanya menguatkan pesan yang sudah mencurigakan.
  const SPAM_NAMES = ["DEWA MAXWIN", "Togel HK Malam", "Info WD Cepat", "Bocoran RTP Live", "Bonus New Member", "Bang Depo 10rb", "M4XW1N Harian", "𝐌𝐀𝐗𝐖𝐈𝐍 Hoki"];
  const GOOD_NAMES = [
    "Dimas Pratama",
    "Nadia Kusuma",
    "Budi Gamer",
    "Salsa Bella",
    "Zahra Nabila",
    "Pandu Wicaksono",
    "Slot Inventory Fan",
    "Gacor Gaming",
    "Zeus Build Master",
    "Rajaslot Hoki",
  ];

  for (const name of SPAM_NAMES) {
    it(`menandai pesan wajar dari akun "${name}"`, () => {
      const result = normal("makasih kak, semangat terus ya", name);
      expect(result.isSpam).toBe(true);
      expect(result.matchedRule).toMatch(/^nama akun: /);
    });
  }

  for (const name of GOOD_NAMES) {
    it(`tidak menandai akun "${name}"`, () => {
      expect(normal("makasih kak, semangat terus ya", name).isSpam).toBe(false);
    });
  }

  it("tanpa authorName, hasil sama persis seperti sebelumnya", () => {
    const withoutName = analyze("makasih kak", { sensitivity: "NORMAL" });
    expect(withoutName.isSpam).toBe(false);
    expect(withoutName.signals).toEqual([]);
  });

  it("pengguna whitelist tetap tidak pernah disaring walau namanya promosi", () => {
    const result = analyze("halo semua", { sensitivity: "NORMAL", authorName: "GACOR_88_OFFICIAL", authorId: "UC1", whitelistedUserIds: ["UC1"] });
    expect(result.isSpam).toBe(false);
  });

  it("sinyal nama menguatkan pesan yang sudah mencurigakan", () => {
    const messageOnly = analyze("bonus new member hari ini", { sensitivity: "NORMAL" });
    const withName = analyze("bonus new member hari ini", { sensitivity: "NORMAL", authorName: "Rajaslot Hoki" });
    expect(withName.score).toBeGreaterThanOrEqual(messageOnly.score);
  });
});

describe("banjir pesan kembar", () => {
  const T0 = Date.UTC(2026, 9, 3, 12, 0, 0);
  const TEXT = "ayo gabung grup kami, penghasilan harian pasti, terbatas hari ini";

  it("pesan pertama lolos; mulai akun ke-4 ditandai sebagai banjir", () => {
    const tracker = new FloodTracker();
    const results = ["a", "b", "c", "d", "e"].map((id, i) => tracker.observe({ authorId: id, text: TEXT, at: T0 + i * 2000 }));
    expect(results.slice(0, 3)).toEqual([null, null, null]);
    expect(results[3]?.layer).toBe("FLOOD");
    expect(results[3]?.strength).toBeGreaterThanOrEqual(0.7);
    expect(results[4]!.strength).toBeGreaterThan(results[3]!.strength);
  });

  it("akun yang sama berulang tidak dihitung sebagai banyak akun", () => {
    const tracker = new FloodTracker();
    const results = Array.from({ length: 10 }, (_, i) => tracker.observe({ authorId: "sama", text: TEXT, at: T0 + i * 1000 }));
    expect(results.every((r) => r === null)).toBe(true);
  });

  it("variasi huruf, spasi, dan simbol tetap dianggap teks yang sama", () => {
    const tracker = new FloodTracker();
    const variants = [TEXT, TEXT.toUpperCase(), TEXT.replace(/ /g, "  "), TEXT.replace(/a/g, "4"), `${TEXT} 🔥`];
    const results = variants.map((text, i) => tracker.observe({ authorId: `u${i}`, text, at: T0 + i * 1000 }));
    expect(results.filter(Boolean).length).toBeGreaterThanOrEqual(1);
  });

  it("pesan di luar jendela waktu tidak dihitung", () => {
    const tracker = new FloodTracker();
    const results = ["a", "b", "c", "d"].map((id, i) => tracker.observe({ authorId: id, text: TEXT, at: T0 + i * 25_000 }));
    expect(results.every((r) => r === null)).toBe(true);
  });

  it("pesan pendek yang wajar kembar (halo, gas) diabaikan", () => {
    const tracker = new FloodTracker();
    const results = Array.from({ length: 12 }, (_, i) => tracker.observe({ authorId: `u${i}`, text: "halo bang", at: T0 + i * 500 }));
    expect(results.every((r) => r === null)).toBe(true);
  });

  it("teks berbeda tidak saling menghitung", () => {
    const tracker = new FloodTracker();
    const results = Array.from({ length: 8 }, (_, i) =>
      tracker.observe({ authorId: `u${i}`, text: `pesan unik nomor ${i} yang cukup panjang untuk diperiksa`, at: T0 + i * 500 }),
    );
    expect(results.every((r) => r === null)).toBe(true);
  });
});

describe("Mode Darurat", () => {
  const T0 = Date.UTC(2026, 9, 3, 12, 0, 0);

  it("aktif bila ≥ ambang deteksi dalam 60 detik, lalu bertahan 3 menit", () => {
    const monitor = new EmergencyMonitor();
    for (let i = 0; i < EMERGENCY_TRIGGER - 1; i++) monitor.record(T0 + i * 1000);
    expect(monitor.isActive(T0 + 20_000)).toBe(false);
    monitor.record(T0 + (EMERGENCY_TRIGGER - 1) * 1000);
    const lastAt = T0 + (EMERGENCY_TRIGGER - 1) * 1000;
    expect(monitor.isActive(lastAt + 1)).toBe(true);
    expect(monitor.endsAt).toBe(lastAt + EMERGENCY_DURATION_MS);
    expect(monitor.isActive(lastAt + EMERGENCY_DURATION_MS - 1)).toBe(true);
    expect(monitor.isActive(lastAt + EMERGENCY_DURATION_MS)).toBe(false);
  });

  it("deteksi yang tersebar jarang tidak memicu", () => {
    const monitor = new EmergencyMonitor();
    for (let i = 0; i < 40; i++) monitor.record(T0 + i * 20_000);
    expect(monitor.endsAt).toBeNull();
  });

  it("serangan yang berlanjut memperpanjang masa darurat", () => {
    const monitor = new EmergencyMonitor();
    for (let i = 0; i < 40; i++) monitor.record(T0 + i * 1000);
    expect(monitor.endsAt).toBe(T0 + 39_000 + EMERGENCY_DURATION_MS);
  });

  it("dapat dilanjutkan dari keadaan tersimpan (batch berikutnya)", () => {
    const first = new EmergencyMonitor();
    for (let i = 0; i < 8; i++) first.record(T0 + i * 1000);
    const resumed = new EmergencyMonitor(first.endsAt, Array.from({ length: 8 }, (_, i) => T0 + i * 1000));
    for (let i = 8; i < 12; i++) resumed.record(T0 + i * 1000);
    expect(resumed.endsAt).not.toBeNull();
  });
});

describe("penilai AI sementara", () => {
  const spammy = ["hubungi wa aku ya, cuan lumayan hari ini", "japri aku via telegram, modal kecil untung besar sekarang", "klik link ini, bonus saldo hadiah terbatas, chat admin"];
  const wajar = [
    "cuan banget hari ini dagangan laris",
    "join member channel dong biar dapet badge",
    "aku mau depo ke bank dulu ya",
    "link discord ada di deskripsi ya",
    "wa aku masuk grup kelas dulu bang",
    "semangat bang, jangan nyerah!",
  ];

  it("memberi peluang tinggi pada pesan ajakan dengan ≥ 3 kelompok ciri", () => {
    for (const text of spammy) expect(heuristicClassifier.classify(text, text.toLowerCase())).toBeGreaterThan(0.6);
  });

  it("obrolan wajar (satu atau dua ciri) mendapat 0", () => {
    for (const text of wajar) expect(heuristicClassifier.classify(text, text.toLowerCase()), text).toBe(0);
  });

  it("zona abu-abu: hanya menaikkan pesan yang sudah punya sinyal aturan, tidak pernah menandai pesan tanpa bukti", async () => {
    const ctx = { sensitivity: "NORMAL" as const };
    const options = { grayZoneOnly: { minBaseSignal: 0.15 }, maxStrength: 0.85 };

    // Tanpa sinyal aturan sama sekali: AI tidak dipanggil.
    const noEvidence = "hubungi wa aku ya, cari penghasilan baru sekarang";
    expect(analyze(noEvidence, ctx).signals.length).toBe(0);
    expect((await analyzeWithClassifier(noEvidence, ctx, heuristicClassifier, options)).isSpam).toBe(false);

    // Ada sinyal lemah ("cuan" 0.3) yang di bawah ambang: AI mendorongnya melewati ambang.
    const gray = "hubungi wa aku ya, cuan lumayan hari ini";
    const base = analyze(gray, ctx);
    expect(base.isSpam).toBe(false);
    const withAi = await analyzeWithClassifier(gray, ctx, heuristicClassifier, options);
    expect(withAi.isSpam).toBe(true);
    expect(withAi.signals.some((s) => s.layer === "AI")).toBe(true);
  });

  it("tanpa classifier hasil sama persis; kegagalan model tidak menjatuhkan analisis", async () => {
    const ctx = { sensitivity: "NORMAL" as const };
    const message = "hubungi wa aku ya, cuan lumayan hari ini";
    expect(await analyzeWithClassifier(message, ctx)).toEqual(analyze(message, ctx));
    const broken: Classifier = { classify: () => Promise.reject(new Error("model mati")) };
    expect(await analyzeWithClassifier(message, ctx, broken)).toEqual(analyze(message, ctx));
  });

  it("batas kekuatan (maxStrength) dihormati", async () => {
    const always: Classifier = { classify: () => 1 };
    const result = await analyzeWithClassifier("cuan lumayan", { sensitivity: "NORMAL" }, always, { maxStrength: 0.5 });
    expect(result.signals.find((s) => s.layer === "AI")?.strength).toBe(0.5);
  });
});
