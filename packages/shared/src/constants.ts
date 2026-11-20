export const PRODUCT_NAME = "JagaLive";
export const BOT_HANDLE = "@JagaLiveBot";

export const SENSITIVITIES = ["RELAXED", "NORMAL", "STRICT"] as const;
export type Sensitivity = (typeof SENSITIVITIES)[number];

/** Skor minimal (0–1) agar sebuah pesan dianggap spam. */
export const SENSITIVITY_THRESHOLDS: Record<Sensitivity, number> = {
  RELAXED: 0.85,
  NORMAL: 0.65,
  STRICT: 0.45,
};

export const DETECTION_LAYERS = [
  "KEYWORD",
  "REGEX",
  "LINK",
  "AI",
  "REPUTATION",
  "MANUAL",
  /** Perlindungan merek: hinaan atau perbandingan terhadap produk kreator. */
  "BRAND",
  /** Banjir: teks yang sama dari banyak akun dalam waktu singkat. */
  "FLOOD",
] as const;
export type DetectionLayer = (typeof DETECTION_LAYERS)[number];

export const MODERATION_ACTIONS = ["FLAG", "DELETE", "TIMEOUT", "BAN"] as const;
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];

/** Aksi yang benar-benar menghapus pesan dari live chat. */
export const REMOVING_ACTIONS: readonly ModerationAction[] = [
  "DELETE",
  "TIMEOUT",
  "BAN",
];

export const RULE_TYPES = ["KEYWORD", "REGEX", "DOMAIN"] as const;
export type RuleType = (typeof RULE_TYPES)[number];

export const BILLING_CYCLES = ["MONTHLY", "YEARLY"] as const;
export type BillingCycle = (typeof BILLING_CYCLES)[number];

export const PAYMENT_METHODS = ["QRIS", "VA_BCA", "VA_MANDIRI", "GOPAY", "OVO"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** Langkah wizard onboarding (urutan = nilai User.onboardingStep). */
export const ONBOARDING_STEPS = [
  "channel",
  "bot-moderator",
  "filter",
  "tes-koneksi",
] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** Keterangan detak worker saat saklar bot dimatikan kreator. */
export const BOT_OFF_DETAIL = "Bot dimatikan";
