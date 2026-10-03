import { describe, expect, it } from "vitest";
import { decodeLeet, deobfuscateLinks, foldUnicode, joinSpacedLetters, normalizeVariants } from "./normalize";
import { extractDomains } from "./links";

const decoded = (message: string) => normalizeVariants(message).find((v) => v.id === "decoded")!.text;

describe("foldUnicode", () => {
  it.each([
    ["Ｓｃａｔｔｅｒ", "scatter"],
    ["𝐆𝐀𝐂𝐎𝐑", "gacor"],
    ["ɢᴀᴄᴏʀ", "gacor"],
    ["ѕlоt", "slot"], // huruf Cyrillic
    ["ⓖⓐⓒⓞⓡ", "gacor"],
    ["🅶🅰🅲🅾🆁", "gacor"],
    ["gácör", "gacor"],
    ["ga​cor", "gacor"], // zero-width space
  ])("%s → %s", (input, expected) => {
    expect(foldUnicode(input)).toBe(expected);
  });
});

describe("decodeLeet", () => {
  it("membalik leetspeak di dalam kata", () => {
    expect(decodeLeet("m4xw1n", "i")).toBe("maxwin");
    expect(decodeLeet("s10t", "l")).toBe("slot");
    expect(decodeLeet("t0t0 t0gel", "i")).toBe("toto togel");
    expect(decodeLeet("b@ndar $lot", "i")).toBe("bandar slot");
  });

  it("tidak merusak angka, satuan, dan nama dengan angka panjang", () => {
    expect(decodeLeet("98% 50jt 10rb 2026", "i")).toBe("98% 50jt 10rb 2026");
    expect(decodeLeet("naga303 x500", "i")).toBe("naga303 x500");
  });
});

describe("joinSpacedLetters", () => {
  it.each([
    ["g.a.c.o.r", "gacor"],
    ["s l o t", "slot"],
    ["g-a-c-o-r", "gacor"],
    ["w d cepat", "wd cepat"],
  ])("%s → %s", (input, expected) => {
    expect(joinSpacedLetters(input)).toBe(expected);
  });

  it("tidak menggabungkan kata biasa", () => {
    expect(joinSpacedLetters("halo bang apa kabar")).toBe("halo bang apa kabar");
  });
});

describe("deobfuscateLinks", () => {
  it.each([
    ["s1tus [dot] com/x", "s1tus.com/x"],
    ["bit . ly/abc", "bit.ly/abc"],
    ["gacor4d(.)net", "gacor4d.net"],
    ["naga303 dot xyz", "naga303.xyz"],
    ["rajaslot777[.]com", "rajaslot777.com"],
    ["situs titik com", "situs.com"],
  ])("%s → %s", (input, expected) => {
    expect(deobfuscateLinks(input)).toBe(expected);
  });

  it("tidak mengubah teks biasa", () => {
    expect(deobfuscateLinks("halo dot bang")).toBe("halo dot bang");
  });
});

describe("extractDomains", () => {
  it("mengambil domain tanpa skema, www, dan path", () => {
    expect(extractDomains("cek https://www.contoh.com/halaman?x=1 dan bit.ly/abc")).toEqual(["contoh.com", "bit.ly"]);
  });

  it("tidak menganggap teks biasa sebagai domain", () => {
    expect(extractDomains("halo bang apa kabar. 3.5 ya, index.js")).toEqual([]);
  });
});

describe("normalizeVariants", () => {
  it("memadatkan huruf berulang", () => {
    expect(decoded("gacoooor")).toBe("gacoor");
    expect(normalizeVariants("gaaacor").find((v) => v.id === "plain")!.tokens).toEqual(["gacor"]);
  });

  it("menyediakan varian 1→l hanya bila ada angka 1 yang berpengaruh", () => {
    expect(normalizeVariants("s10t").map((v) => v.id)).toEqual(["plain", "decoded", "decoded-l"]);
    expect(normalizeVariants("halo bang").map((v) => v.id)).toEqual(["plain", "decoded"]);
  });

  it("memilih arti angka 1 per kata memakai leksikon (s1tus → situs, s10t → slot)", () => {
    const lexicon = new Set(["slot", "gacor"]);
    const variants = normalizeVariants("s1tus s10t", lexicon);
    expect(variants.find((v) => v.id === "decoded-mixed")!.text).toBe("situs slot");
    // tanpa leksikon tidak ada varian campuran
    expect(normalizeVariants("s1tus s10t").some((v) => v.id === "decoded-mixed")).toBe(false);
  });

  it("memotong pesan di atas batas panjang", () => {
    const variant = normalizeVariants("a".repeat(5000))[0]!;
    expect(variant.text.length).toBeLessThanOrEqual(1000);
  });
});
