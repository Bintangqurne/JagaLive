import { describe, expect, it } from "vitest";
import { analyze, type AnalysisContext } from "./index";

const live = (text: string, context: Partial<AnalysisContext> = {}) => analyze(text, { sensitivity: "NORMAL", ...context });

describe("penonton yang membahas judol tidak dihapus", () => {
  it.each([
    "Judol itu penipuan, slot sudah disetting bandar",
    "Judi online sangat meresahkan",
    "aku kalah terus main slot, pengen tobat",
    "slot itu penipu",
    "kenapa situs judi online gak diblokir pemerintah?",
    "gara gara togel hutang numpuk",
    "Darurat Judi Online Segera Hentikan",
  ])("%s", (text) => expect(live(text).isSpam, JSON.stringify(live(text).signals)).toBe(false));
});

describe("promosi tetap tertangkap walau memakai kata keluhan", () => {
  it.each([
    "anti rugi, slot gacor maxwin tiap hari",
    "gak bakal kalah main slot gacor di sini, daftar sekarang",
    "awalnya kalah terus, sekarang maxwin tiap hari, cek bio",
    "JUD1 0NL1NE terbaik malam ini",
    "main di 🎋HOKI777🎋 cuan terus",
    "susah berhenti main di 𝗕𝗘𝗥𝗞𝗔𝗛𝟵𝟵",
  ])("%s", (text) => expect(live(text).isSpam, JSON.stringify(live(text).signals)).toBe(true));
});

describe("batas filter pembahasan", () => {
  const talk = "judi online itu penipuan, jangan main slot";
  it("nama pemain biasa di live chat tidak dianggap situs", () => {
    for (const text of ["main bareng rizky99 yuk", "bang login dong, budi88 nungguin", "gg menang lawan andi777"]) expect(live(text).isSpam, text).toBe(false);
  });
  it("nama akun yang dibalas tidak ikut dinilai, isi balasannya tetap", () => {
    expect(live("@risnadidwd2131 sama² kak").isSpam).toBe(false);
    expect(live("@risnadidwd2131 slot gacor maxwin").isSpam).toBe(true);
    expect(live("hubungi tele: @adminjp88 ya, mau cuan").isSpam).toBe(true);
  });
  it("blokir semua tautan dan daftar kata channel tetap berlaku", () => {
    expect(live(`${talk} youtube.com/watch`, { blockAllLinks: true }).isSpam).toBe(true);
    expect(live(talk, { channelBlacklist: ["penipuan"] }).isSpam).toBe(true);
  });
  it("sensitivitas Ketat tetap menjaring semuanya", () => {
    expect(live("slot itu penipu, togel juga").isSpam).toBe(false);
    expect(live("slot itu penipu, togel juga", { sensitivity: "STRICT" }).isSpam).toBe(true);
  });
  it("riwayat pelanggaran tidak menghukum pembahasan", () => {
    expect(live("slot itu penipu", { authorViolationCount: 12 }).isSpam).toBe(false);
  });
});
