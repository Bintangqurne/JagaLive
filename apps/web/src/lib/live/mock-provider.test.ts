import { analyze } from "@jagalive/detection";
import { describe, expect, it } from "vitest";

import { ATTACK_END, ATTACK_START, ATTACK_PERIOD, BASE_INTERVAL_MS, CAMPAIGN_END, CAMPAIGN_START, FLOOD_END, FLOOD_START, MockProvider } from "./mock-provider";
import { MessagePipeline } from "@jagalive/engine/pipeline";

const START = new Date("2026-10-02T10:00:00.000Z");
const make = (seed: number, now?: () => Date) => new MockProvider({ seed, startedAt: START, now });

describe("MockProvider: determinisme", () => {
  it("pesan nomor n sama persis untuk seed yang sama", () => {
    const a = make(42);
    const b = make(42);
    for (const i of [0, 1, 17, 250, 1999]) expect(a.messageAt(i)).toEqual(b.messageAt(i));
  });

  it("seed berbeda menghasilkan aliran berbeda", () => {
    const a = Array.from({ length: 50 }, (_, i) => make(1).messageAt(i).text).join("|");
    const b = Array.from({ length: 50 }, (_, i) => make(2).messageAt(i).text).join("|");
    expect(a).not.toBe(b);
  });

  it("id pesan unik dan memuat seed serta nomor urut", () => {
    const p = make(7);
    const ids = Array.from({ length: 300 }, (_, i) => p.messageAt(i).id);
    expect(new Set(ids).size).toBe(300);
    expect(ids[5]).toBe("sim:7:5");
  });
});

describe("MockProvider: waktu", () => {
  it("waktu tiba monoton naik dan countAt konsisten dengan offsetMs", () => {
    const p = make(3);
    for (let i = 1; i < 2000; i++) expect(p.offsetMs(i)).toBeGreaterThan(p.offsetMs(i - 1));
    for (const elapsed of [0, 500, 900, 12_345, 600_000]) {
      const count = p.countAt(elapsed);
      if (count > 0) expect(p.offsetMs(count - 1)).toBeLessThanOrEqual(elapsed);
      expect(p.offsetMs(count)).toBeGreaterThan(elapsed);
    }
  });

  it("countAt tidak pernah menurun dan kira-kira satu pesan per interval", () => {
    const p = make(3);
    let previous = 0;
    for (let t = 0; t <= 120_000; t += 777) {
      const count = p.countAt(t);
      expect(count).toBeGreaterThanOrEqual(previous);
      previous = count;
    }
    expect(Math.abs(p.countAt(900_000) - 900_000 / BASE_INTERVAL_MS)).toBeLessThan(3);
    expect(p.countAt(-1)).toBe(0);
  });

  it("poll mengembalikan pesan sejak kursor secara berurutan dan tidak menggandakan", async () => {
    let clock = START.getTime() + 20_000;
    const p = make(9, () => new Date(clock));
    const first = await p.poll(0);
    expect(first.messages.map((m) => m.index)).toEqual(Array.from({ length: first.nextCursor }, (_, i) => i));
    const again = await p.poll(first.nextCursor);
    expect(again.messages).toHaveLength(0);
    clock += 10_000;
    const later = await p.poll(first.nextCursor);
    expect(later.messages[0]?.index).toBe(first.nextCursor);
    expect(later.nextCursor).toBe(p.countAt(30_000));
  });

  it("tidak melebihi batas pesan per poll bila tertinggal lama", async () => {
    const p = make(9, () => new Date(START.getTime() + 3_600_000));
    const result = await p.poll(0);
    expect(result.messages.length).toBeLessThanOrEqual(150);
    expect(result.nextCursor).toBe(result.messages.length);
  });
});

describe("MockProvider: serangan bot", () => {
  it("jendela serangan memuat jauh lebih banyak spam", () => {
    const p = make(11);
    const share = (from: number, to: number) => {
      let spam = 0;
      for (let i = from; i < to; i++) if (p.groundTruth(i) === "spam") spam++;
      return spam / (to - from);
    };
    let attackShare = 0;
    let calmShare = 0;
    for (let k = 0; k < 8; k++) {
      attackShare += share(k * ATTACK_PERIOD + ATTACK_START, k * ATTACK_PERIOD + ATTACK_END) / 8;
      calmShare += share(k * ATTACK_PERIOD + ATTACK_END, (k + 1) * ATTACK_PERIOD + ATTACK_START) / 8;
    }
    expect(attackShare).toBeGreaterThan(0.7);
    expect(calmShare).toBeLessThan(0.15);
  });

  it("serangan pertama terjadi dalam semenit pertama (cocok untuk demo)", () => {
    const p = make(11);
    expect(p.offsetMs(ATTACK_START)).toBeLessThan(60_000);
  });
});

describe("MockProvider vs engine deteksi (NORMAL)", () => {
  // Mengukur apa yang akan dilihat pengguna di Live Simulasi.
  const results = { spam: { total: 0, caught: 0 }, normal: { total: 0, flagged: 0 } };
  for (const seed of [101, 202, 303]) {
    const p = make(seed);
    for (let i = 0; i < 1500; i++) {
      const m = p.messageAt(i);
      const flagged = analyze(m.text, { sensitivity: "NORMAL" }).isSpam;
      const truth = p.groundTruth(i);
      if (truth === "spam") {
        results.spam.total++;
        if (flagged) results.spam.caught++;
      } else if (truth === "normal") {
        results.normal.total++;
        if (flagged) results.normal.flagged++;
      }
    }
  }

  it("menangkap sedikitnya 90% spam yang disamarkan", () => {
    expect(results.spam.caught / results.spam.total).toBeGreaterThanOrEqual(0.9);
  });

  it("menjaring tidak lebih dari 1% chat wajar", () => {
    expect(results.normal.flagged / results.normal.total).toBeLessThanOrEqual(0.01);
  });
});

describe("MockProvider: kampanye hitam terhadap produk", () => {
  const TERMS = ["RakaGear"];
  const makeBrand = (seed: number) => new MockProvider({ seed, startedAt: START, brandTerms: TERMS });
  const brandOptions = { terms: TERMS };

  it("tanpa nama produk, aliran pesan identik dan tidak pernah ada pesan 'brand'", () => {
    const plain = make(5);
    const empty = new MockProvider({ seed: 5, startedAt: START, brandTerms: [] });
    for (let i = 0; i < 1000; i++) {
      expect(empty.messageAt(i)).toEqual(plain.messageAt(i));
      expect(plain.groundTruth(i)).not.toBe("brand");
    }
  });

  it("dengan nama produk, pesan lain tetap sama dan hanya pesan produk yang berbeda", () => {
    const plain = make(5);
    const withBrand = makeBrand(5);
    let replaced = 0;
    for (let i = 0; i < 1500; i++) {
      if (withBrand.brandKindAt(i) === null) expect(withBrand.messageAt(i)).toEqual(plain.messageAt(i));
      else replaced++;
    }
    expect(replaced).toBeGreaterThan(20);
  });

  it("deterministik dan jendela kampanye jauh lebih ramai dari biasanya", () => {
    const a = makeBrand(21);
    const b = makeBrand(21);
    for (const i of [3, 120, 135, 420, 1111]) expect(a.messageAt(i)).toEqual(b.messageAt(i));

    let campaign = 0;
    let calm = 0;
    const periods = 10;
    for (let k = 0; k < periods; k++) {
      for (let i = 0; i < ATTACK_PERIOD; i++) {
        if (a.brandKindAt(k * ATTACK_PERIOD + i) === null) continue;
        if (MockProvider.isCampaign(i)) campaign++;
        else calm++;
      }
    }
    expect(campaign / (periods * (CAMPAIGN_END - CAMPAIGN_START))).toBeGreaterThan(0.3);
    expect(calm / (periods * (ATTACK_PERIOD - (CAMPAIGN_END - CAMPAIGN_START)))).toBeLessThan(0.06);
  });

  it("kampanye pertama muncul dalam beberapa menit pertama (cocok untuk demo)", () => {
    expect(makeBrand(21).offsetMs(CAMPAIGN_START)).toBeLessThan(180_000);
  });

  it("engine menangkap semua hinaan/perbandingan dan tidak menyentuh pesan aman maupun chat wajar", () => {
    const tally = { attack: { total: 0, caught: 0 }, safe: { total: 0, flagged: 0 }, normal: { total: 0, flagged: 0 } };
    for (const seed of [11, 22, 33]) {
      const p = makeBrand(seed);
      for (let i = 0; i < 1500; i++) {
        const m = p.messageAt(i);
        if (p.groundTruth(i) === "spam") continue;
        const result = analyze(m.text, { sensitivity: "NORMAL", brand: brandOptions });
        const kind = p.brandKindAt(i);
        if (kind === "disparage" || kind === "comparison") {
          tally.attack.total++;
          if (result.isSpam && result.layer === "BRAND") tally.attack.caught++;
        } else if (kind === "safe") {
          tally.safe.total++;
          if (result.isSpam) tally.safe.flagged++;
        } else {
          tally.normal.total++;
          if (result.isSpam) tally.normal.flagged++;
        }
      }
    }
    expect(tally.attack.total).toBeGreaterThan(100);
    expect(tally.attack.caught).toBe(tally.attack.total);
    expect(tally.safe.total).toBeGreaterThan(30);
    expect(tally.safe.flagged).toBe(0);
    expect(tally.normal.flagged / tally.normal.total).toBeLessThanOrEqual(0.01);
  });
});
describe("MockProvider: banjir, nama akun, dan pesan abu-abu (lewat pipeline)", () => {
  const BASE = { sensitivity: "NORMAL" as const };
  const run = async (seed: number, over: Partial<ConstructorParameters<typeof MessagePipeline>[0]>, count = 1500) => {
    const provider = make(seed);
    const pipeline = new MessagePipeline({
      context: BASE,
      checkAuthorNames: true,
      floodProtection: true,
      emergencyMode: false,
      aiDetection: false,
      ...over,
    });
    const tally: Record<string, { total: number; flagged: number }> = {};
    for (let i = 0; i < count; i++) {
      const m = provider.messageAt(i);
      const result = await pipeline.evaluate({ authorId: m.authorId, authorName: m.authorName, text: m.text, at: m.publishedAt.getTime() });
      const truth = provider.groundTruth(i);
      tally[truth] ??= { total: 0, flagged: 0 };
      tally[truth].total++;
      if (result.isSpam) tally[truth].flagged++;
    }
    return tally;
  };
  const rate = (t?: { total: number; flagged: number }) => (t && t.total > 0 ? t.flagged / t.total : 0);

  it("jendela banjir muncul sebelum serangan spam pertama dan dalam setengah menit pertama", () => {
    const p = make(31);
    expect(p.offsetMs(FLOOD_START)).toBeLessThan(30_000);
    expect(FLOOD_END).toBeLessThanOrEqual(ATTACK_START);
    let flood = 0;
    for (let i = FLOOD_START; i < FLOOD_END; i++) if (p.groundTruth(i) === "flood") flood++;
    expect(flood).toBeGreaterThanOrEqual(12);
  });

  it("gelombang banjir: teks identik dari banyak akun berbeda", () => {
    const p = make(31);
    const texts = new Map<string, Set<string>>();
    for (let i = FLOOD_START; i < FLOOD_END; i++) {
      if (p.groundTruth(i) !== "flood") continue;
      const m = p.messageAt(i);
      texts.set(m.text, (texts.get(m.text) ?? new Set()).add(m.authorId));
    }
    expect(texts.size).toBeLessThanOrEqual(3);
    expect(Math.max(...[...texts.values()].map((s) => s.size))).toBeGreaterThanOrEqual(5);
  });

  it("nama akun: tertangkap bila diaktifkan, lolos bila dimatikan", async () => {
    const on = await run(41, { checkAuthorNames: true });
    const off = await run(41, { checkAuthorNames: false });
    expect(on.name!.total).toBeGreaterThan(15);
    expect(rate(on.name)).toBe(1);
    expect(rate(off.name)).toBe(0);
  });

  it("banjir: sebagian besar tertangkap (3 pesan awal tiap gelombang lolos) dan tidak ada bila dimatikan", async () => {
    const on = await run(41, { floodProtection: true }, 400);
    const off = await run(41, { floodProtection: false }, 400);
    expect(on.flood!.total).toBeGreaterThan(10);
    expect(rate(on.flood)).toBeGreaterThanOrEqual(0.5);
    expect(rate(off.flood)).toBe(0);
  });

  it("pesan abu-abu: hanya tertangkap paket dengan deteksi AI", async () => {
    const free = await run(51, { aiDetection: false });
    const pro = await run(51, { aiDetection: true });
    expect(pro.gray!.total).toBeGreaterThan(15);
    expect(rate(free.gray)).toBe(0);
    expect(rate(pro.gray)).toBeGreaterThanOrEqual(0.9);
  });

  it("chat wajar tetap hampir tidak pernah terjaring, di Free maupun Pro (≤ 1%)", async () => {
    for (const aiDetection of [false, true]) {
      for (const seed of [61, 62, 63]) {
        const tally = await run(seed, { aiDetection });
        expect(rate(tally.normal), `seed ${seed} ai=${aiDetection}`).toBeLessThanOrEqual(0.01);
      }
    }
  });

  it("serangan spam tetap tertangkap ≥ 90% dengan semua lapisan aktif", async () => {
    const tally = await run(71, { aiDetection: true, emergencyMode: true });
    expect(rate(tally.spam)).toBeGreaterThanOrEqual(0.9);
  });

  it("curhat dan kecaman soal judol tidak dihapus, juga saat Mode Darurat (≤ 2%)", async () => {
    for (const emergencyMode of [false, true]) {
      const tally = await run(71, { aiDetection: true, emergencyMode });
      expect(tally.talk!.total).toBeGreaterThan(40);
      expect(rate(tally.talk), `darurat=${emergencyMode}`).toBeLessThanOrEqual(0.02);
      expect(rate(tally.normal), `darurat=${emergencyMode}`).toBeLessThanOrEqual(0.02);
    }
  });

  it("Mode Darurat memicu saat serangan spam dan tidak bila dimatikan", async () => {
    const run2 = async (emergencyMode: boolean) => {
      const provider = make(81);
      const pipeline = new MessagePipeline({ context: BASE, checkAuthorNames: true, floodProtection: true, emergencyMode, aiDetection: false });
      for (let i = 0; i < ATTACK_END + 20; i++) {
        const m = provider.messageAt(i);
        await pipeline.evaluate({ authorId: m.authorId, authorName: m.authorName, text: m.text, at: m.publishedAt.getTime() });
      }
      return pipeline.emergencyUntil;
    };
    expect(await run2(true)).not.toBeNull();
    expect(await run2(false)).toBeNull();
  });
});