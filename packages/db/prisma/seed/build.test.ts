import { describe, expect, it } from "vitest";
import { actionPolicySchema, REMOVING_ACTIONS } from "@jagalive/shared";
import { buildSeedData, DEMO_ACCOUNTS, SAMPLE_COUNTS } from "./build";

const NOW = new Date("2026-10-02T09:00:00.000Z");
const data = buildSeedData(NOW);

const unique = (values: string[]) => new Set(values).size === values.length;

describe("seed data", () => {
  it("deterministik untuk waktu yang sama", () => {
    expect(JSON.stringify(buildSeedData(NOW))).toBe(JSON.stringify(data));
  });

  it("berisi tiga paket dan akun demo", () => {
    expect(data.plans.map((p) => p.name)).toEqual(["Free", "Pro", "Business"]);
    expect(data.users.find((u) => u.id === DEMO_ACCOUNTS.admin.id)?.role).toBe("ADMIN");
    expect(data.users.find((u) => u.id === DEMO_ACCOUNTS.newCreator.id)?.onboardingStep).toBe(0);
    expect(data.channels.some((c) => c.userId === DEMO_ACCOUNTS.newCreator.id)).toBe(false);
  });

  it("punya ±100 global rules dengan pola unik per tipe", () => {
    expect(data.globalRules.length).toBeGreaterThanOrEqual(90);
    expect(data.globalRules.length).toBeLessThanOrEqual(130);
    expect(unique(data.globalRules.map((r) => `${r.type}:${r.pattern}`))).toBe(true);
  });

  it("perlindungan merek: Raka punya nama produk dan log layer BRAND yang konsisten", () => {
    const channel = data.channels.find((c) => c.userId === DEMO_ACCOUNTS.creator.id)!;
    const settings = data.settings.find((s) => s.channelId === channel.id)!;
    expect(settings.brandProtection).toBe(true);
    const terms = data.wordLists.filter((w) => w.channelId === channel.id && w.type === "BRAND");
    expect(terms.length).toBeGreaterThanOrEqual(1);
    // Hanya channel Raka yang punya nama produk.
    expect(data.wordLists.filter((w) => w.type === "BRAND").every((w) => w.channelId === channel.id)).toBe(true);

    const brandLogs = data.logs.filter((l) => l.detectionLayer === "BRAND");
    expect(SAMPLE_COUNTS.brand).toBeGreaterThanOrEqual(10);
    expect(brandLogs.length).toBeGreaterThan(5);
    // Pelanggaran merek hanya dihapus (atau ditandai di mode simulasi), tanpa timeout/ban.
    expect(brandLogs.every((l) => l.action === "DELETE" || l.action === "FLAG")).toBe(true);
    expect(brandLogs.every((l) => /^merek /.test(l.matchedRule ?? ""))).toBe(true);
  });

  it("semua regex global valid", () => {
    for (const rule of data.globalRules.filter((r) => r.type === "REGEX")) {
      expect(() => new RegExp(rule.pattern, "i"), rule.pattern).not.toThrow();
    }
  });

  it("id, email, orderId, dan pesan per sesi unik", () => {
    expect(unique(data.users.map((u) => u.id!))).toBe(true);
    expect(unique(data.users.map((u) => u.email))).toBe(true);
    expect(unique(data.channels.map((c) => c.youtubeChannelId))).toBe(true);
    expect(unique(data.transactions.map((t) => t.orderId))).toBe(true);
    expect(unique(data.transactions.map((t) => t.id!))).toBe(true);
    expect(unique(data.logs.map((l) => `${l.sessionId}:${l.youtubeMessageId}`))).toBe(true);
  });

  it("relasi mengarah ke baris yang ada", () => {
    const users = new Set(data.users.map((u) => u.id));
    const channels = new Set(data.channels.map((c) => c.id));
    const sessions = new Set(data.sessions.map((s) => s.id));
    const plans = new Set(data.plans.map((p) => p.id));
    expect(data.channels.every((c) => users.has(c.userId))).toBe(true);
    expect(data.settings.every((s) => channels.has(s.channelId))).toBe(true);
    expect(data.sessions.every((s) => channels.has(s.channelId))).toBe(true);
    expect(data.logs.every((l) => sessions.has(l.sessionId))).toBe(true);
    expect(data.subscriptions.every((s) => users.has(s.userId) && plans.has(s.planId))).toBe(true);
    expect(data.transactions.every((t) => users.has(t.userId) && plans.has(t.planId))).toBe(true);
    expect(data.globalRules.every((r) => !r.createdBy || users.has(r.createdBy))).toBe(true);
  });

  it("satu langganan per user", () => {
    expect(unique(data.subscriptions.map((s) => s.userId))).toBe(true);
  });

  it("action policy tiap channel valid", () => {
    for (const s of data.settings) {
      expect(actionPolicySchema.safeParse(s.actionPolicy).success).toBe(true);
    }
  });

  it("kreator demo punya ±15 sesi dan ±500 log yang beragam", () => {
    const rakaSessions = data.sessions.filter((s) => s.channelId === "ch_raka");
    expect(rakaSessions).toHaveLength(15);
    expect(data.logs.length).toBeGreaterThan(300);
    expect(data.logs.length).toBeLessThan(700);
    for (const layer of ["KEYWORD", "REGEX", "LINK", "REPUTATION", "MANUAL"]) {
      expect(data.logs.some((l) => l.detectionLayer === layer), layer).toBe(true);
    }
    for (const action of ["FLAG", "DELETE", "TIMEOUT", "BAN"]) {
      expect(data.logs.some((l) => l.action === action), action).toBe(true);
    }
    expect(data.logs.some((l) => l.fpStatus === "PENDING")).toBe(true);
    expect(data.logs.some((l) => l.undone)).toBe(true);
  });

  it("contoh pesan seed berasal dari engine deteksi dan cukup banyak", () => {
    expect(SAMPLE_COUNTS.spam).toBeGreaterThanOrEqual(25);
    expect(SAMPLE_COUNTS.reputation).toBeGreaterThanOrEqual(2);
    expect(SAMPLE_COUNTS.falsePositive).toBeGreaterThanOrEqual(3);
    expect(SAMPLE_COUNTS.manual).toBeGreaterThanOrEqual(2);
    for (const log of data.logs.filter((l) => l.detectionLayer !== "MANUAL")) {
      expect(log.score).toBeGreaterThan(0);
      expect(log.matchedRule).toBeTruthy();
      expect(log.normalizedMessage).toBeTruthy();
    }
  });

  it("statistik sesi cocok dengan log-nya", () => {
    for (const session of data.sessions.filter((s) => s.channelId === "ch_raka")) {
      const logs = data.logs.filter((l) => l.sessionId === session.id);
      const active = logs.filter((l) => !l.undone);
      expect(session.spamDeleted).toBe(active.filter((l) => (REMOVING_ACTIONS as readonly string[]).includes(l.action)).length);
      expect(session.usersTimedOut).toBe(active.filter((l) => l.action === "TIMEOUT").length);
      expect(session.usersBanned).toBe(active.filter((l) => l.action === "BAN").length);
      expect(session.messagesChecked).toBeGreaterThan(logs.length);
    }
  });

  it("eskalasi per user per sesi mengikuti kebijakan (hapus → timeout → ban)", () => {
    const order = ["DELETE", "TIMEOUT", "BAN"];
    const perAuthor = new Map<string, string[]>();
    for (const l of data.logs) {
      if (l.action === "FLAG" || l.detectionLayer === "MANUAL") continue;
      const key = `${l.sessionId}:${l.authorId}`;
      perAuthor.set(key, [...(perAuthor.get(key) ?? []), l.action]);
    }
    for (const [key, actions] of perAuthor) {
      expect(actions.length, key).toBeLessThanOrEqual(3);
      actions.forEach((a, i) => expect(a, key).toBe(order[i]));
    }
  });

  it("kuota terpakai kreator demo wajar untuk paket Pro", () => {
    const sub = data.subscriptions.find((s) => s.userId === DEMO_ACCOUNTS.creator.id)!;
    expect(sub.liveSecondsUsed).toBeGreaterThan(0);
    expect(sub.liveSecondsUsed).toBeLessThan(100 * 3600);
  });

  it("transaksi mencakup semua status", () => {
    for (const status of ["PAID", "PENDING", "FAILED", "REFUNDED"]) {
      expect(data.transactions.some((t) => t.status === status), status).toBe(true);
    }
    expect(data.transactions.length).toBeGreaterThanOrEqual(18);
  });

  it("subscription mencakup status TRIAL, ACTIVE, dan PAST_DUE (masih dalam masa tenggang)", () => {
    for (const status of ["TRIAL", "ACTIVE", "PAST_DUE"]) {
      expect(data.subscriptions.some((s) => s.status === status), status).toBe(true);
    }
    const graceMs = 7 * 86_400_000;
    for (const s of data.subscriptions.filter((x) => x.status === "PAST_DUE")) {
      const end = (s.currentPeriodEnd as Date).getTime();
      expect(end).toBeLessThan(NOW.getTime());
      expect(NOW.getTime() - end).toBeLessThan(graceMs);
    }
  });

  it("langganan yang sudah lapse ke Free tercatat (lapsedAt + lapsedFromPlan) dan tidak ada yang kedaluwarsa tanpa status", () => {
    const lapsed = data.subscriptions.filter((s) => s.lapsedAt);
    expect(lapsed.length).toBeGreaterThanOrEqual(1);
    const freeId = data.plans.find((p) => p.name === "Free")!.id;
    for (const s of lapsed) {
      expect(s.planId).toBe(freeId);
      expect(s.lapsedFromPlan).toBeTruthy();
    }
    // Tak ada langganan aktif yang periodenya sudah lewat (akan diubah saat pertama kali dibuka).
    const stale = data.subscriptions.filter((s) => s.status === "ACTIVE" && (s.currentPeriodEnd as Date).getTime() <= NOW.getTime());
    expect(stale.map((s) => s.id)).toEqual([]);
  });
});
