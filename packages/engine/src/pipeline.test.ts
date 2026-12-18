import { describe, expect, it } from "vitest";

import { MessagePipeline, type PipelineConfig, type PipelineMessage } from "./pipeline";

const T0 = Date.UTC(2026, 9, 3, 12, 0, 0);
const config = (over: Partial<PipelineConfig> = {}): PipelineConfig => ({
  context: { sensitivity: "NORMAL" },
  checkAuthorNames: true,
  floodProtection: true,
  emergencyMode: false,
  aiDetection: false,
  ...over,
});
const msg = (i: number, text: string, over: Partial<PipelineMessage> = {}): PipelineMessage => ({
  authorId: `u${i}`,
  authorName: `Viewer ${i}`,
  text,
  at: T0 + i * 1000,
  ...over,
});

describe("nama akun", () => {
  it("menandai pesan wajar dari akun berbukti kuat bila diaktifkan, dan tidak bila dimatikan", async () => {
    const m = msg(1, "makasih kak, semangat ya", { authorName: "DEWA MAXWIN" });
    expect((await new MessagePipeline(config()).evaluate(m)).isSpam).toBe(true);
    expect((await new MessagePipeline(config({ checkAuthorNames: false })).evaluate(m)).isSpam).toBe(false);
  });
});

describe("banjir", () => {
  const TEXT = "ayo gabung grup kami, penghasilan harian pasti, terbatas hari ini";

  it("pesan sama dari akun berbeda: mulai akun ke-4 ditandai FLOOD", async () => {
    const pipeline = new MessagePipeline(config());
    const results = [];
    for (let i = 0; i < 6; i++) results.push(await pipeline.evaluate(msg(i, TEXT)));
    expect(results.slice(0, 3).every((r) => !r.isSpam)).toBe(true);
    expect(results.slice(3).every((r) => r.isSpam && r.layer === "FLOOD")).toBe(true);
  });

  it("kalimat kembar penonton asli tanpa ciri promosi tidak ditandai", async () => {
    for (const text of ["selamat ulang tahun bang semoga sehat selalu", "halo bang dari bandung hadir", "GG GG GG GG GG GG GG GG GG"]) {
      const pipeline = new MessagePipeline(config());
      for (let i = 0; i < 12; i++) expect((await pipeline.evaluate(msg(i, text))).isSpam, text).toBe(false);
    }
  });

  it("kembar dengan ciri promosi (tautan, kontak, ajakan, uang) tetap ditandai", async () => {
    for (const text of ["mampir ke bit.ly/hadiahlive ya teman teman", "info lebih lanjut wa admin kami ya kak", "cek profil aku ada info penting buat kalian"]) {
      const pipeline = new MessagePipeline(config());
      const results = [];
      for (let i = 0; i < 6; i++) results.push(await pipeline.evaluate(msg(i, text)));
      expect(results[5]!.isSpam, text).toBe(true);
    }
  });

  it("dimatikan: tidak pernah ditandai", async () => {
    const pipeline = new MessagePipeline(config({ floodProtection: false }));
    for (let i = 0; i < 8; i++) expect((await pipeline.evaluate(msg(i, TEXT))).isSpam).toBe(false);
  });

  it("pengguna whitelist tidak ikut terhitung maupun ditandai", async () => {
    const pipeline = new MessagePipeline(config({ context: { sensitivity: "NORMAL", whitelistedUserIds: ["u0", "u1", "u2", "u3", "u4", "u5"] } }));
    for (let i = 0; i < 6; i++) expect((await pipeline.evaluate(msg(i, TEXT))).isSpam).toBe(false);
  });

  it("memutar ulang riwayat (warm) menghasilkan keputusan yang sama dengan proses berkelanjutan", async () => {
    const all = Array.from({ length: 10 }, (_, i) => msg(i, TEXT));
    const continuous = new MessagePipeline(config());
    const expected: boolean[] = [];
    for (const m of all) expected.push((await continuous.evaluate(m)).isSpam);

    const resumed = new MessagePipeline(config());
    resumed.warm(all.slice(0, 5));
    const got: boolean[] = [];
    for (const m of all.slice(5)) got.push((await resumed.evaluate(m)).isSpam);
    expect(got).toEqual(expected.slice(5));
  });
});

describe("penilai AI", () => {
  const GRAY = "hubungi wa aku ya, cuan lumayan hari ini";

  it("hanya bekerja untuk paket yang punya deteksi AI", async () => {
    const free = await new MessagePipeline(config({ aiDetection: false })).evaluate(msg(1, GRAY));
    const pro = await new MessagePipeline(config({ aiDetection: true })).evaluate(msg(1, GRAY));
    expect(free.isSpam).toBe(false);
    expect(pro.isSpam).toBe(true);
    expect(pro.signals.some((s) => s.layer === "AI")).toBe(true);
  });

  it("tidak menandai obrolan wajar walau AI aktif", async () => {
    const pipeline = new MessagePipeline(config({ aiDetection: true }));
    for (const [i, text] of ["cuan banget hari ini dagangan laris", "join member channel dong", "aku mau depo ke bank dulu", "wa aku masuk grup kelas dulu"].entries()) {
      expect((await pipeline.evaluate(msg(i, text))).isSpam, text).toBe(false);
    }
  });
});

describe("Mode Darurat", () => {
  const SPAM = "maxwin togel gacor hari ini";
  const GRAY = "cuan depo malam ini"; // dua sinyal, skor 0,58: di bawah ambang Normal (0,65), di atas Ketat (0,45)

  it("serangan memicu mode darurat; pesan abu-abu ditandai hanya selama mode aktif", async () => {
    const pipeline = new MessagePipeline(config({ emergencyMode: true }));
    expect((await pipeline.evaluate(msg(0, GRAY))).isSpam).toBe(false);
    for (let i = 1; i <= 14; i++) await pipeline.evaluate(msg(i, `${SPAM} ${i}`));
    expect(pipeline.emergencyUntil).not.toBeNull();
    const during = await pipeline.evaluate(msg(15, GRAY));
    expect(during.emergency).toBe(true);
    expect(during.isSpam).toBe(true);
    // Satu kata ambigu dan curhat penonton tetap aman walau sedang darurat.
    for (const text of ["wah gacor bang", "slot itu penipuan, aku kalah terus"]) expect((await pipeline.evaluate(msg(16, text))).isSpam, text).toBe(false);
    // Lama setelah serangan berhenti, kembali normal.
    const later = await pipeline.evaluate(msg(15, GRAY, { at: T0 + 15_000 + 10 * 60_000 }));
    expect(later.emergency).toBe(false);
    expect(later.isSpam).toBe(false);
  });

  it("dimatikan: tidak pernah aktif dan tidak ada waktu darurat", async () => {
    const pipeline = new MessagePipeline(config({ emergencyMode: false }));
    for (let i = 1; i <= 20; i++) await pipeline.evaluate(msg(i, `${SPAM} ${i}`));
    expect(pipeline.emergencyUntil).toBeNull();
    expect((await pipeline.evaluate(msg(30, GRAY))).emergency).toBe(false);
  });

  it("dapat dilanjutkan dari keadaan tersimpan di batch berikutnya", async () => {
    const first = new MessagePipeline(config({ emergencyMode: true }));
    for (let i = 1; i <= 14; i++) await first.evaluate(msg(i, `${SPAM} ${i}`));
    const resumed = new MessagePipeline(config({ emergencyMode: true, emergencyUntil: first.emergencyUntil!.getTime() }));
    expect((await resumed.evaluate(msg(16, GRAY))).emergency).toBe(true);
  });
});
