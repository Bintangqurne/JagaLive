import { describe, expect, it } from "vitest";
import { analyze, analyzeWithClassifier, DEFAULT_GLOBAL_RULES, type AnalysisContext, type Classifier } from "./index";
import { NORMAL_MESSAGES, SPAM_MESSAGES } from "./corpus";

const normal: AnalysisContext = { sensitivity: "NORMAL" };

describe("corpus", () => {
  it("memenuhi jumlah minimal", () => {
    expect(SPAM_MESSAGES.length).toBeGreaterThanOrEqual(40);
    expect(NORMAL_MESSAGES.length).toBeGreaterThanOrEqual(20);
  });
});

describe("pesan spam judol (disamarkan) terdeteksi pada sensitivitas NORMAL", () => {
  it.each(SPAM_MESSAGES.map((m) => [m]))("%s", (message) => {
    const result = analyze(message, normal);
    expect(result.isSpam, `skor ${result.score}, sinyal: ${JSON.stringify(result.signals)}`).toBe(true);
    expect(result.layer).not.toBeNull();
    expect(result.matchedRule).not.toBeNull();
  });
});

describe("pesan wajar tidak terjaring pada sensitivitas NORMAL", () => {
  it.each(NORMAL_MESSAGES.map((m) => [m]))("%s", (message) => {
    const result = analyze(message, normal);
    expect(result.isSpam, `skor ${result.score}, sinyal: ${JSON.stringify(result.signals)}`).toBe(false);
  });
});

describe("skor & ambang", () => {
  it("skor selalu dalam rentang 0–1 dan ambang mengikuti sensitivitas", () => {
    for (const message of [...SPAM_MESSAGES, ...NORMAL_MESSAGES]) {
      const r = analyze(message, normal);
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(1);
    }
    expect(analyze("x", { sensitivity: "RELAXED" }).threshold).toBe(0.85);
    expect(analyze("x", normal).threshold).toBe(0.65);
    expect(analyze("x", { sensitivity: "STRICT" }).threshold).toBe(0.45);
  });

  it("sensitivitas STRICT menjaring pesan ambigu yang lolos di NORMAL", () => {
    const message = "gacor banget mainnya bang";
    expect(analyze(message, { sensitivity: "RELAXED" }).isSpam).toBe(false);
    expect(analyze(message, normal).isSpam).toBe(false);
    expect(analyze(message, { sensitivity: "STRICT" }).isSpam).toBe(true);
  });

  it("sensitivitas RELAXED melonggarkan pesan yang tertangkap di NORMAL", () => {
    const message = "slot pragmatic jp paus malam ini";
    expect(analyze(message, normal).isSpam).toBe(true);
    expect(analyze(message, { sensitivity: "RELAXED" }).isSpam).toBe(false);
  });

  it("pesan kosong atau hanya spasi aman", () => {
    expect(analyze("", normal)).toMatchObject({ isSpam: false, score: 0, layer: null });
    expect(analyze("   \n ", normal).isSpam).toBe(false);
  });

  it("pesan sangat panjang tetap diproses cepat", () => {
    const long = "halo bang ".repeat(5000) + "slot gacor maxwin";
    const start = performance.now();
    analyze(long, normal);
    expect(performance.now() - start).toBeLessThan(250);
  });
});

describe("alasan deteksi", () => {
  it("melaporkan layer dan aturan terkuat", () => {
    const r = analyze("https://dewaslot88.vip/daftar bonus 100%", normal);
    expect(r.layer).toBe("LINK");
    expect(r.matchedRule).toBe("domain: dewaslot88.vip");
  });

  it("menandai penyamaran sebagai sinyal tersendiri", () => {
    const r = analyze("ɢᴀᴄᴏʀ ʙᴀɴɢᴇᴛ ᴏʟʏᴍᴘᴜs", normal);
    expect(r.signals.some((s) => s.rule.startsWith("penyamaran"))).toBe(true);
    expect(r.normalized).toContain("gacor");
  });

  it("mengembalikan teks ternormalisasi", () => {
    expect(analyze("g.a.c.o.r m4xw1n", normal).normalized).toBe("gacor maxwin");
  });
});

describe("whitelist", () => {
  it("user whitelist tidak pernah disaring", () => {
    const ctx: AnalysisContext = { ...normal, authorId: "UCmod", whitelistedUserIds: ["UCmod"] };
    expect(analyze("slot gacor maxwin daftar situs", ctx).isSpam).toBe(false);
    expect(analyze("slot gacor maxwin daftar situs", { ...normal, authorId: "UCother", whitelistedUserIds: ["UCmod"] }).isSpam).toBe(true);
  });

  it("whitelist kata channel mengecualikan frasa tersebut", () => {
    const message = "gacor banget mainnya bang";
    expect(analyze(message, { sensitivity: "STRICT" }).isSpam).toBe(true);
    expect(analyze(message, { sensitivity: "STRICT", channelWhitelist: ["gacor banget"] }).isSpam).toBe(false);
  });

  it("frasa whitelist tidak bisa dipakai menyelundupkan spam", () => {
    const ctx: AnalysisContext = { ...normal, channelWhitelist: ["slot inventory"] };
    expect(analyze("slot inventory penuh nih", ctx).isSpam).toBe(false);
    expect(analyze("slot inventory gacor maxwin daftar di situs terpercaya", ctx).isSpam).toBe(true);
  });

  it("aturan ALLOW global mengecualikan pola", () => {
    const rules = [
      ...DEFAULT_GLOBAL_RULES,
      { pattern: "gacor banget", type: "KEYWORD" as const, effect: "ALLOW" as const, weight: 1 },
    ];
    expect(analyze("gacor banget mainnya bang", { sensitivity: "STRICT", rules }).isSpam).toBe(false);
  });
});

describe("blacklist, tautan, dan reputasi", () => {
  it("blacklist kata channel selalu dianggap spam", () => {
    expect(analyze("pakai kodepromo99 ya", normal).isSpam).toBe(false);
    const r = analyze("pakai kodepromo99 ya", { ...normal, channelBlacklist: ["kodepromo99"] });
    expect(r.isSpam).toBe(true);
    expect(r.matchedRule).toContain("kodepromo99");
  });

  it("blacklist kata pendek hanya cocok sebagai kata utuh", () => {
    const ctx: AnalysisContext = { ...normal, channelBlacklist: ["joki"] };
    expect(analyze("terima jasa joki rank murah", ctx).isSpam).toBe(true);
    expect(analyze("bajoki enak banget", ctx).isSpam).toBe(false);
  });

  it("blockAllLinks memblokir tautan apa pun", () => {
    const message = "tutorialnya di youtube.com/watch ya";
    expect(analyze(message, normal).isSpam).toBe(false);
    const r = analyze(message, { ...normal, blockAllLinks: true });
    expect(r.isSpam).toBe(true);
    expect(r.layer).toBe("LINK");
  });

  it("blockSuspiciousDomains=false mengabaikan aturan domain", () => {
    const message = "daftar di bit.ly/xyz sekarang";
    expect(analyze(message, normal).score).toBeGreaterThan(analyze(message, { ...normal, blockSuspiciousDomains: false }).score);
  });

  it("reputasi buruk menaikkan skor pesan yang sudah mencurigakan", () => {
    const message = "kak cek bio aku yaa 🔥🔥";
    expect(analyze(message, normal).isSpam).toBe(false);
    const r = analyze(message, { ...normal, authorViolationCount: 7 });
    expect(r.isSpam).toBe(true);
    expect(r.layer).toBe("REPUTATION");
  });

  it("reputasi buruk saja tidak menghukum pesan netral", () => {
    expect(analyze("halo bang, apa kabar?", { ...normal, authorViolationCount: 50 }).isSpam).toBe(false);
  });

  it("aturan tidak valid atau nonaktif diabaikan", () => {
    const rules = [
      { pattern: "([", type: "REGEX" as const, weight: 1 },
      { pattern: "halo", type: "KEYWORD" as const, weight: 1, isActive: false },
    ];
    expect(analyze("halo bang", { ...normal, rules }).isSpam).toBe(false);
  });
});

describe("hook classifier (AI)", () => {
  const fake = (p: number): Classifier => ({ classify: () => p });

  it("tanpa classifier hasilnya sama dengan analyze", async () => {
    expect(await analyzeWithClassifier("slot gacor maxwin", normal)).toEqual(analyze("slot gacor maxwin", normal));
  });

  it("classifier menambah sinyal AI", async () => {
    const message = "kak cek bio aku yaa";
    expect(analyze(message, normal).isSpam).toBe(false);
    const r = await analyzeWithClassifier(message, normal, fake(0.95));
    expect(r.isSpam).toBe(true);
    expect(r.layer).toBe("AI");
  });

  it("kegagalan classifier tidak menjatuhkan analisis", async () => {
    const broken: Classifier = {
      classify: () => {
        throw new Error("model offline");
      },
    };
    expect(await analyzeWithClassifier("slot gacor maxwin", normal, broken)).toEqual(analyze("slot gacor maxwin", normal));
  });
});
