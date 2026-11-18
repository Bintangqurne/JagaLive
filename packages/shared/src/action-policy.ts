import { z } from "zod";

const SEVERITY = { DELETE: 1, TIMEOUT: 2, BAN: 3 } as const;

const policyStepSchema = z
  .object({
    action: z.enum(["DELETE", "TIMEOUT", "BAN"]),
    /** Wajib untuk TIMEOUT, diabaikan untuk aksi lain. */
    timeoutSeconds: z.number().int().min(10).max(86_400).optional(),
  })
  .refine((step) => step.action !== "TIMEOUT" || step.timeoutSeconds !== undefined, {
    message: "TIMEOUT wajib punya timeoutSeconds",
    path: ["timeoutSeconds"],
  });

/**
 * Kebijakan eskalasi per sesi live. `steps[i]` berlaku untuk pelanggaran ke-(i+1);
 * pelanggaran di luar daftar memakai langkah terakhir.
 */
export const actionPolicySchema = z
  .object({
    steps: z.array(policyStepSchema).min(1).max(5),
  })
  .refine(
    ({ steps }) =>
      steps.every((step, i) => i === 0 || SEVERITY[step.action] >= SEVERITY[steps[i - 1]!.action]),
    { message: "Eskalasi tidak boleh menurun (hapus → timeout → ban)", path: ["steps"] },
  );

export type ActionPolicy = z.infer<typeof actionPolicySchema>;

export const DEFAULT_ACTION_POLICY: ActionPolicy = {
  steps: [
    { action: "DELETE" },
    { action: "TIMEOUT", timeoutSeconds: 300 },
    { action: "BAN" },
  ],
};

export const POLICY_PRESET_IDS = ["standar", "hapus", "lembut", "tegas"] as const;
export type PolicyPresetId = (typeof POLICY_PRESET_IDS)[number];

/** Pilihan kebijakan siap pakai untuk wizard onboarding dan pengaturan moderasi. */
export const ACTION_POLICY_PRESETS: Record<
  PolicyPresetId,
  { label: string; description: string; policy: ActionPolicy }
> = {
  standar: {
    label: "Standar",
    description: "Hapus pesan, lalu timeout 5 menit, lalu ban.",
    policy: DEFAULT_ACTION_POLICY,
  },
  hapus: {
    label: "Hapus saja",
    description: "Selalu hapus pesannya saja, tanpa timeout atau ban. Hemat kuota YouTube.",
    // Langkah terakhir berlaku untuk semua pelanggaran berikutnya, jadi satu langkah = selalu hapus.
    policy: { steps: [{ action: "DELETE" }] },
  },
  lembut: {
    label: "Lembut",
    description: "Hapus pesan, lalu timeout 5 menit. Tanpa ban otomatis.",
    policy: { steps: [{ action: "DELETE" }, { action: "TIMEOUT", timeoutSeconds: 300 }] },
  },
  tegas: {
    label: "Tegas",
    description: "Hapus pesan pada pelanggaran pertama, lalu langsung ban.",
    policy: { steps: [{ action: "DELETE" }, { action: "BAN" }] },
  },
};

/** Cocokkan kebijakan tersimpan dengan preset; "kustom" bila tidak ada yang sama persis. */
export function detectPolicyPreset(policy: unknown): PolicyPresetId | "kustom" {
  const parsed = actionPolicySchema.safeParse(policy);
  if (!parsed.success) return "kustom";
  const json = JSON.stringify(parsed.data);
  const match = POLICY_PRESET_IDS.find((id) => JSON.stringify(ACTION_POLICY_PRESETS[id].policy) === json);
  return match ?? "kustom";
}

export interface ResolvedAction {
  action: "FLAG" | "DELETE" | "TIMEOUT" | "BAN";
  timeoutSeconds?: number;
}

/**
 * Tentukan aksi untuk pelanggaran ke-`violationNumber` (mulai dari 1) milik seorang user.
 * Mode simulasi hanya mencatat (FLAG) tanpa menindak.
 */
export function resolveAction(
  policy: ActionPolicy,
  violationNumber: number,
  simulationMode: boolean,
): ResolvedAction {
  if (simulationMode) return { action: "FLAG" };
  const index = Math.min(Math.max(violationNumber, 1), policy.steps.length) - 1;
  const step = policy.steps[index]!;
  return step.action === "TIMEOUT"
    ? { action: "TIMEOUT", timeoutSeconds: step.timeoutSeconds }
    : { action: step.action };
}
