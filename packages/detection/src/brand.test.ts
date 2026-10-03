import { describe, expect, it } from "vitest";

import { analyze } from "./analyze";
import type { BrandOptions } from "./types";

const brand: BrandOptions = { terms: ["RakaGear"] };
const check = (message: string, options: BrandOptions = brand, sensitivity: "RELAXED" | "NORMAL" | "STRICT" = "NORMAL") =>
  analyze(message, { sensitivity, brand: options });

const DISPARAGING = [
  "RakaGear jelek banget, jangan beli!",
  "rakagear itu produk sampah",
  "penipu! RakaGear cuma bisa ngibul",
  "kapok pake RakaGear, rusak dalam seminggu",
  "RakaGear abal-abal gaes",
  "Hati-hati sama RakaGear, scam",
  "jangan percaya review RakaGear, bohong semua",
  "RakaGear kemahalan buat kualitas segitu",
  "gak worth it beli RakaGear",
  "RakaGear tidak bagus sama sekali",
  "RAKAGEAR murahan banget",
  "nyesel beli Raka Gear",
];

const COMPARING = [
  "mending pake merk lain daripada RakaGear",
  "RakaGear kalah jauh sama merk sebelah",
  "lebih bagus produk sebelah dibanding RakaGear",
  "RakaGear vs kompetitor, jelas kompetitor menang",
  "bagusan yang lain ketimbang RakaGear",
  "kenapa gak pake yang lebih murah dari RakaGear?",
  "RakaGear lebih mahal dibanding yang lain",
];

const SAFE = [
  "RakaGear keren banget kak",
  "produknya RakaGear awet ya, udah setahun",
  "kak RakaGear masih ada stok?",
  "makasih rekomendasinya, jadi beli RakaGear",
  "RakaGear gak jelek kok, malah bagus",
  "RakaGear bukan penipu, aku udah beli dua kali",
  "ada diskon RakaGear nggak hari ini?",
  "RakaGear worth it sih",
  "RakaGear tidak terlalu jelek",
  "halo kak, salam dari Surabaya",
  "game ini jelek banget alurnya", // menghina hal lain, bukan merek
  "RakaGear bagus. Tapi kopinya sampah", // hinaan di klausa lain tanpa nama merek
  "kapok nonton film itu, jelek, padahal RakaGear sponsornya bagus",
];

describe("perlindungan merek: hinaan", () => {
  for (const message of DISPARAGING) {
    it(`menandai: ${message}`, () => {
      const result = check(message);
      expect(result.isSpam).toBe(true);
      expect(result.layer).toBe("BRAND");
      expect(result.matchedRule).toMatch(/^merek /);
    });
  }
});

describe("perlindungan merek: perbandingan", () => {
  for (const message of COMPARING) {
    it(`menandai: ${message}`, () => {
      const result = check(message);
      expect(result.isSpam).toBe(true);
      expect(result.layer).toBe("BRAND");
    });
  }
});

describe("perlindungan merek: pesan aman", () => {
  for (const message of SAFE) {
    it(`tidak menandai: ${message}`, () => {
      expect(check(message).isSpam).toBe(false);
    });
  }
});

describe("perlindungan merek: penyamaran dan sensitivitas", () => {
  it("menangkap nama dan hinaan yang disamarkan", () => {
    expect(check("r4k4 g34r j3l3k banget").isSpam).toBe(true);
    expect(check("ＲａｋａＧｅａｒ ｓａｍｐａｈ").isSpam).toBe(true);
    expect(check("r a k a g e a r  penipu").isSpam).toBe(true);
  });

  it("tetap ditandai pada sensitivitas LONGGAR (skor di atas ambang)", () => {
    expect(check("RakaGear jelek banget", brand, "RELAXED").isSpam).toBe(true);
    expect(check("RakaGear vs kompetitor", brand, "RELAXED").isSpam).toBe(true);
  });

  it("alasan menyebut nama merek dan kata pemicunya", () => {
    expect(check("RakaGear jelek banget").matchedRule).toBe('merek RakaGear: hinaan "jelek"');
    expect(check("RakaGear vs kompetitor").matchedRule).toBe('merek RakaGear: perbandingan "vs"');
  });

  it("hinaan menang atas perbandingan bila keduanya ada", () => {
    expect(check("RakaGear jelek, mending beli yang lain").matchedRule).toContain("hinaan");
  });
});

describe("perlindungan merek: pengaturan", () => {
  it("tanpa nama merek atau tanpa opsi brand, tidak ada yang terjadi", () => {
    expect(analyze("RakaGear jelek banget", { sensitivity: "NORMAL" }).isSpam).toBe(false);
    expect(check("RakaGear jelek banget", { terms: [] }).isSpam).toBe(false);
    expect(check("RakaGear jelek banget", { terms: ["x"] }).isSpam).toBe(false); // nama terlalu pendek diabaikan
  });

  it("opsi hinaan dan perbandingan bisa dimatikan terpisah", () => {
    const onlyCompare: BrandOptions = { terms: ["RakaGear"], disparage: false };
    expect(check("RakaGear jelek banget", onlyCompare).isSpam).toBe(false);
    expect(check("RakaGear vs kompetitor", onlyCompare).isSpam).toBe(true);

    const onlyDisparage: BrandOptions = { terms: ["RakaGear"], comparison: false };
    expect(check("RakaGear jelek banget", onlyDisparage).isSpam).toBe(true);
    expect(check("RakaGear vs kompetitor", onlyDisparage).isSpam).toBe(false);

    expect(check("RakaGear jelek vs kompetitor", { terms: ["RakaGear"], disparage: false, comparison: false }).isSpam).toBe(false);
  });

  it("mendukung beberapa nama produk", () => {
    const many: BrandOptions = { terms: ["RakaGear", "Raka Mouse"] };
    expect(check("raka mouse sampah", many).isSpam).toBe(true);
    expect(check("rakagear sampah", many).isSpam).toBe(true);
    expect(check("kopi sampah", many).isSpam).toBe(false);
  });

  it("whitelist channel tetap berlaku (frasa dipotong sebelum dicocokkan)", () => {
    const result = analyze("RakaGear jelek banget", {
      sensitivity: "NORMAL",
      brand,
      channelWhitelist: ["RakaGear jelek banget"],
    });
    expect(result.isSpam).toBe(false);
  });

  it("pengguna whitelist tidak pernah ditindak", () => {
    const result = analyze("RakaGear jelek banget", { sensitivity: "NORMAL", brand, authorId: "UC1", whitelistedUserIds: ["UC1"] });
    expect(result.isSpam).toBe(false);
  });

  it("tidak mengubah hasil untuk spam judol biasa", () => {
    const withBrand = analyze("gacor maxwin wd cepat di situs slot88", { sensitivity: "NORMAL", brand });
    const without = analyze("gacor maxwin wd cepat di situs slot88", { sensitivity: "NORMAL" });
    expect(withBrand.isSpam).toBe(true);
    expect(withBrand.layer).toBe(without.layer);
    expect(withBrand.score).toBe(without.score);
  });
});
