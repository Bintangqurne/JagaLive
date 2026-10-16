import { DEFAULT_ACTION_POLICY } from "@jagalive/shared";
import { describe, expect, it } from "vitest";

import { moderateBatch, summarizeHistory, type BatchInput, type BatchMessage, type HistoryLog } from "./moderate";

const T0 = Date.UTC(2026, 9, 17, 12, 0, 0);
const SPAM = "gacor parah, depo 10rb langsung WD di slot88 bosku";

const msg = (index: number, authorId: string, text: string): BatchMessage => ({
  id: `m${index}`,
  index,
  authorId,
  authorName: `Penonton ${authorId}`,
  text,
  publishedAt: new Date(T0 + index * 1000),
});

const input = (messages: BatchMessage[], over: Partial<BatchInput> = {}): BatchInput => ({
  context: { sensitivity: "NORMAL" },
  policy: DEFAULT_ACTION_POLICY,
  simulationMode: false,
  checkAuthorNames: true,
  floodProtection: false,
  emergencyMode: false,
  aiDetection: false,
  emergencyUntil: null,
  history: { violations: new Map(), bannedAt: new Map(), recentDetections: [] },
  reputation: new Map(),
  warmup: [],
  messages,
  ...over,
});

describe("moderateBatch", () => {
  it("menaikkan tindakan per pelanggar dan berhenti memeriksa akun yang sudah di-ban", async () => {
    const messages = [0, 1, 2, 3, 4].map((i) => msg(i, "bot", SPAM));
    const out = await moderateBatch(input(messages));
    const actions = out.logs.map((l) => l.action);
    expect(actions[0]).toBe("DELETE");
    expect(actions).toContain("BAN");
    // Setelah BAN tidak ada pesan lain dari akun itu yang diperiksa.
    const banAt = actions.indexOf("BAN");
    expect(out.logs).toHaveLength(banAt + 1);
    expect(out.checked).toBe(banAt + 1);
    expect(out.removedPerAuthor.get("bot")).toBe(banAt + 1);
  });

  it("melanjutkan hitungan pelanggaran dari riwayat", async () => {
    const fresh = await moderateBatch(input([msg(10, "bot", SPAM)]));
    const repeat = await moderateBatch(
      input([msg(10, "bot", SPAM)], { history: { violations: new Map([["bot", 5]]), bannedAt: new Map(), recentDetections: [] } }),
    );
    expect(fresh.logs[0]?.action).toBe("DELETE");
    expect(repeat.logs[0]?.action).not.toBe("DELETE");
  });

  it("mode simulasi hanya menandai dan tidak menambah reputasi", async () => {
    const out = await moderateBatch(input([msg(0, "bot", SPAM)], { simulationMode: true }));
    expect(out.logs[0]?.action).toBe("FLAG");
    expect(out.removedPerAuthor.size).toBe(0);
    expect(out.stats.spamDeleted).toBe(0);
  });

  it("akun yang di-ban sebelum batch (indeks tidak diketahui) dilewati", async () => {
    const out = await moderateBatch(
      input([msg(0, "bot", SPAM), msg(1, "baik", "halo semua")], {
        history: { violations: new Map(), bannedAt: new Map([["bot", -1]]), recentDetections: [] },
      }),
    );
    expect(out.checked).toBe(1);
    expect(out.logs).toHaveLength(0);
  });

  it("pesan wajar tidak dicatat", async () => {
    const out = await moderateBatch(input([msg(0, "a", "mantap bang lanjut game berikutnya")]));
    expect(out.logs).toHaveLength(0);
    expect(out.checked).toBe(1);
  });
});

describe("summarizeHistory", () => {
  const log = (over: Partial<HistoryLog>): HistoryLog => ({
    authorId: "a",
    action: "DELETE",
    undone: false,
    detectionLayer: "KEYWORD",
    youtubeMessageId: "x",
    createdAt: new Date(T0),
    ...over,
  });

  it("mengabaikan log yang dibatalkan, tidak menghitung MANUAL/BRAND, dan mencatat ban", () => {
    const history = summarizeHistory(
      [
        log({}),
        log({ undone: true }),
        log({ detectionLayer: "MANUAL" }),
        log({ detectionLayer: "BRAND" }),
        log({ authorId: "b", action: "BAN", youtubeMessageId: "known" }),
        log({ authorId: "c", action: "BAN", youtubeMessageId: "yt-id" }),
      ],
      { indexOf: (id) => (id === "known" ? 7 : undefined), since: T0 },
    );
    expect(history.violations.get("a")).toBe(1);
    expect(history.bannedAt.get("b")).toBe(7);
    expect(history.bannedAt.get("c")).toBe(-1);
    // MANUAL tidak dihitung sebagai deteksi untuk Mode Darurat.
    expect(history.recentDetections).toHaveLength(5);
  });
});
