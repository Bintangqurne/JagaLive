import { heuristicClassifier } from "@jagalive/detection";
import { describe, expect, it, vi } from "vitest";

import { createJudolClassifier, defaultAiClassifier } from "./judol-classifier";

function reply(scores: Record<string, number>): typeof fetch {
  return vi.fn(async () => new Response(JSON.stringify({ results: [{ scores }] }), { status: 200 })) as unknown as typeof fetch;
}

describe("createJudolClassifier", () => {
  it("memakai skor tertinggi dari promo dan partisipasi", async () => {
    const classifier = createJudolClassifier({ baseUrl: "http://x", fetchImpl: reply({ judol_promo: 0.2, judol_diskusi: 0.99, judol_partisipasi: 0.8 }) });
    expect(await classifier.classify("a", "a")).toBe(0.8);
  });

  it("mengabaikan diskusi dan skor di bawah ambang", async () => {
    const classifier = createJudolClassifier({ baseUrl: "http://x", fetchImpl: reply({ judol_promo: 0.3, judol_diskusi: 0.99, judol_partisipasi: 0.1 }) });
    expect(await classifier.classify("hk lotto brapa bang", "hk lotto brapa bang")).toBe(0);
  });

  it("memakai cache untuk pesan yang sama", async () => {
    const fetchImpl = reply({ judol_promo: 0.95 });
    const classifier = createJudolClassifier({ baseUrl: "http://x", fetchImpl });
    await classifier.classify("spam", "spam");
    await classifier.classify("spam", "spam");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("kembali ke heuristik saat layanan gagal, lalu melewati layanan sementara", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("mati");
    }) as unknown as typeof fetch;
    let t = 0;
    const classifier = createJudolClassifier({ baseUrl: "http://x", fetchImpl, failureLimit: 2, cooldownMs: 1000, now: () => t });
    const text = "hubungi wa 0812345678 untung 5 juta hari ini";
    const expected = await heuristicClassifier.classify(text, text);
    expect(await classifier.classify(text, text)).toBe(expected);
    expect(await classifier.classify(`${text} 2`, `${text} 2`)).toBeGreaterThanOrEqual(0);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    // Sedang dilewati: tidak ada panggilan baru.
    await classifier.classify(`${text} 3`, `${text} 3`);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    // Setelah cooldown dicoba lagi.
    t = 2000;
    await classifier.classify(`${text} 4`, `${text} 4`);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("menganggap jawaban non-200 sebagai kegagalan", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 500 })) as unknown as typeof fetch;
    const classifier = createJudolClassifier({ baseUrl: "http://x", fetchImpl });
    expect(await classifier.classify("halo", "halo")).toBe(await heuristicClassifier.classify("halo", "halo"));
  });
});

describe("defaultAiClassifier", () => {
  it("heuristik bila JUDOL_ML_URL kosong, model bila diisi", () => {
    expect(defaultAiClassifier({})).toBe(heuristicClassifier);
    expect(defaultAiClassifier({ JUDOL_ML_URL: "http://127.0.0.1:8765" })).not.toBe(heuristicClassifier);
  });
});

describe("token Hugging Face (JUDOL_ML_TOKEN)", () => {
  it("dikirim sebagai Authorization: Bearer bila diisi", async () => {
    const seen: unknown[] = [];
    const fetchImpl = (async (_url: string, init?: RequestInit) => {
      seen.push(init?.headers);
      return new Response(JSON.stringify({ results: [{ scores: { judol_promo: 0.9 } }] }), { status: 200 });
    }) as unknown as typeof fetch;
    await createJudolClassifier({ baseUrl: "https://x.hf.space", token: " hf_abc ", fetchImpl }).classify("a", "a");
    await createJudolClassifier({ baseUrl: "https://x.hf.space", fetchImpl }).classify("b", "b");
    expect(seen[0]).toMatchObject({ Authorization: "Bearer hf_abc" });
    expect(seen[1]).not.toHaveProperty("Authorization");
  });
});
