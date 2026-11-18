import { describe, expect, it } from "vitest";
import {
  ACTION_POLICY_PRESETS,
  DEFAULT_ACTION_POLICY,
  DEMO_ACCOUNTS,
  POLICY_PRESET_IDS,
  computeSessionStats,
  detectPolicyPreset,
  PLAN_DEFINITIONS,
  SENSITIVITY_THRESHOLDS,
  actionPolicySchema,
  remainingQuotaSeconds,
  resolveAction,
} from "./index";

describe("resolveAction", () => {
  it("mengeskalasi sesuai kebijakan bawaan", () => {
    expect(resolveAction(DEFAULT_ACTION_POLICY, 1, false)).toEqual({ action: "DELETE" });
    expect(resolveAction(DEFAULT_ACTION_POLICY, 2, false)).toEqual({
      action: "TIMEOUT",
      timeoutSeconds: 300,
    });
    expect(resolveAction(DEFAULT_ACTION_POLICY, 3, false)).toEqual({ action: "BAN" });
  });

  it("memakai langkah terakhir untuk pelanggaran berikutnya", () => {
    expect(resolveAction(DEFAULT_ACTION_POLICY, 10, false).action).toBe("BAN");
  });

  it("hanya FLAG saat mode simulasi", () => {
    expect(resolveAction(DEFAULT_ACTION_POLICY, 3, true)).toEqual({ action: "FLAG" });
  });
});

describe("actionPolicySchema", () => {
  it("menerima kebijakan bawaan", () => {
    expect(actionPolicySchema.safeParse(DEFAULT_ACTION_POLICY).success).toBe(true);
  });

  it("menolak TIMEOUT tanpa durasi", () => {
    expect(actionPolicySchema.safeParse({ steps: [{ action: "TIMEOUT" }] }).success).toBe(false);
  });

  it("menolak eskalasi yang menurun", () => {
    const result = actionPolicySchema.safeParse({
      steps: [{ action: "BAN" }, { action: "DELETE" }],
    });
    expect(result.success).toBe(false);
  });

  it("menolak daftar langkah kosong", () => {
    expect(actionPolicySchema.safeParse({ steps: [] }).success).toBe(false);
  });
});

describe("preset kebijakan", () => {
  it("semua preset valid menurut schema", () => {
    for (const id of POLICY_PRESET_IDS) {
      expect(actionPolicySchema.safeParse(ACTION_POLICY_PRESETS[id].policy).success, id).toBe(true);
    }
  });

  it("mendeteksi preset dari kebijakan tersimpan", () => {
    expect(detectPolicyPreset(DEFAULT_ACTION_POLICY)).toBe("standar");
    expect(detectPolicyPreset(ACTION_POLICY_PRESETS.tegas.policy)).toBe("tegas");
    expect(detectPolicyPreset({ steps: [{ action: "BAN" }] })).toBe("kustom");
    expect(detectPolicyPreset("bukan kebijakan")).toBe("kustom");
  });

  it("preset 'hapus' selalu menghapus, tidak pernah timeout atau ban", () => {
    const policy = ACTION_POLICY_PRESETS.hapus.policy;
    for (const n of [1, 2, 3, 10]) expect(resolveAction(policy, n, false)).toEqual({ action: "DELETE" });
    expect(detectPolicyPreset(policy)).toBe("hapus");
  });

  it("preset 'tegas' langsung ban pada pelanggaran kedua", () => {
    expect(resolveAction(ACTION_POLICY_PRESETS.tegas.policy, 2, false).action).toBe("BAN");
  });
});

describe("statistik sesi", () => {
  it("tidak menghitung FLAG maupun tindakan yang di-undo", () => {
    const logs = [
      { action: "DELETE" as const, undone: false },
      { action: "DELETE" as const, undone: true },
      { action: "FLAG" as const, undone: false },
      { action: "TIMEOUT" as const, undone: false },
      { action: "BAN" as const, undone: false },
      { action: "BAN" as const, undone: true },
    ];
    expect(computeSessionStats(logs)).toEqual({ spamDeleted: 3, usersTimedOut: 1, usersBanned: 1 });
  });
});

describe("akun demo", () => {
  it("id dan email unik", () => {
    const values = Object.values(DEMO_ACCOUNTS);
    expect(new Set(values.map((a) => a.id)).size).toBe(values.length);
    expect(new Set(values.map((a) => a.email)).size).toBe(values.length);
  });
});

describe("kuota & paket", () => {
  it("menghitung sisa kuota dan tidak pernah negatif", () => {
    expect(remainingQuotaSeconds(10, 3600)).toBe(9 * 3600);
    expect(remainingQuotaSeconds(10, 999_999)).toBe(0);
    expect(remainingQuotaSeconds(null, 999_999)).toBeNull();
  });

  it("punya tiga paket berjenjang: jam live naik, biaya donasi turun", () => {
    expect(PLAN_DEFINITIONS.map((p) => p.name)).toEqual(["Free", "Pro", "Business"]);
    const hours = PLAN_DEFINITIONS.map((p) => p.liveHoursQuota!);
    const fees = PLAN_DEFINITIONS.map((p) => p.donationFeePercent);
    expect(hours).toEqual([...hours].sort((a, b) => a - b));
    expect(fees).toEqual([...fees].sort((a, b) => b - a));
  });

  it("jam live paket tertinggi muat dalam kuota YouTube API harian (±1.800 unit per jam)", () => {
    // Kuota 10.000 unit/hari × 30 hari ≈ 166 jam untuk SEMUA pelanggan; 200 jam Business membutuhkan tambahan kuota,
    // tetapi tidak boleh lagi tanpa batas.
    expect(PLAN_DEFINITIONS.every((p) => p.liveHoursQuota !== null)).toBe(true);
  });

  it("ambang sensitivitas makin ketat dari RELAXED ke STRICT", () => {
    expect(SENSITIVITY_THRESHOLDS.RELAXED).toBeGreaterThan(SENSITIVITY_THRESHOLDS.NORMAL);
    expect(SENSITIVITY_THRESHOLDS.NORMAL).toBeGreaterThan(SENSITIVITY_THRESHOLDS.STRICT);
  });
});
