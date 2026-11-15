import { POLICY_PRESET_IDS, SENSITIVITIES } from "@jagalive/shared";
import { z } from "zod";

/** Logika bersama wizard onboarding (dipakai komponen klien dan server action). */

export const ONBOARDING_STEP_IDS = ["channel", "bot", "filter", "tes"] as const;
export type OnboardingStepId = (typeof ONBOARDING_STEP_IDS)[number];

/** Teks pilihan sensitivitas (dipakai wizard onboarding dan pengaturan moderasi). */
export const SENSITIVITY_COPY: Record<(typeof SENSITIVITIES)[number], { label: string; description: string }> = {
  RELAXED: { label: "Longgar", description: "Hanya spam yang sangat jelas. Paling sedikit salah hapus." },
  NORMAL: { label: "Normal", description: "Seimbang untuk sebagian besar kreator (disarankan)." },
  STRICT: { label: "Ketat", description: "Menjaring lebih banyak; cocok saat channel sedang diserang bot." },
};

export const MAX_WORDS_PER_LIST = 50;
export const MIN_WORD_LENGTH = 2;
export const MAX_WORD_LENGTH = 40;

/** Pecah teks (satu kata/frasa per baris atau dipisah koma) menjadi daftar unik tanpa membedakan huruf besar/kecil. */
export function parseWordList(text: string): string[] {
  const seen = new Set<string>();
  const words: string[] = [];
  for (const raw of text.split(/[\n,]/)) {
    const word = raw.trim().replace(/\s+/g, " ");
    if (!word) continue;
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    words.push(word);
  }
  return words;
}

function wordListError(text: string): string | null {
  const words = parseWordList(text);
  if (words.length > MAX_WORDS_PER_LIST) return `Maksimal ${MAX_WORDS_PER_LIST} kata/frasa.`;
  const tooShort = words.find((w) => w.length < MIN_WORD_LENGTH);
  if (tooShort) return `"${tooShort}" terlalu pendek (minimal ${MIN_WORD_LENGTH} karakter).`;
  const tooLong = words.find((w) => w.length > MAX_WORD_LENGTH);
  if (tooLong) return `"${tooLong.slice(0, 20)}…" terlalu panjang (maksimal ${MAX_WORD_LENGTH} karakter).`;
  return null;
}

const wordListField = z
  .string()
  .max(2000, "Terlalu panjang.")
  .superRefine((text, ctx) => {
    const error = wordListError(text);
    if (error) ctx.addIssue({ code: "custom", message: error });
  });

export const filterFormSchema = z.object({
  sensitivity: z.enum(SENSITIVITIES),
  policyPreset: z.enum(POLICY_PRESET_IDS),
  blockAllLinks: z.boolean(),
  blockSuspiciousDomains: z.boolean(),
  simulationMode: z.boolean(),
  /** Kata/frasa yang selalu dianggap spam. */
  blacklist: wordListField,
  /** Kata/frasa yang dikecualikan (mis. "slot inventory"). */
  whitelist: wordListField,
});

export type FilterFormValues = z.infer<typeof filterFormSchema>;

export const DEFAULT_FILTER_VALUES: FilterFormValues = {
  sensitivity: "NORMAL",
  policyPreset: "standar",
  blockAllLinks: false,
  blockSuspiciousDomains: true,
  simulationMode: false,
  blacklist: "",
  whitelist: "",
};

export const CHANNEL_OPTION_IDS = ["0", "1", "2"] as const;
export type ChannelOptionId = (typeof CHANNEL_OPTION_IDS)[number];

export interface SampleChannel {
  /** ChannelOptionId untuk channel contoh; ID channel YouTube untuk channel sungguhan. */
  optionId: string;
  /** ID channel YouTube (fiktif untuk channel contoh). */
  youtubeChannelId: string;
  title: string;
  handle: string;
  subscribers: string;
  thumbnail: string;
}

/** Tiga channel contoh milik pengguna (stand-in daftar channel dari akun Google). */
export function sampleChannels(userId: string, name: string): SampleChannel[] {
  const first = name.trim().split(/\s+/)[0] || "Kreator";
  const slug = first.toLowerCase().replace(/[^a-z0-9]/g, "") || "kreator";
  const variants: { title: string; suffix: string; subscribers: string }[] = [
    { title: `${first} Gaming`, suffix: "gaming", subscribers: "12,4 rb subscriber" },
    { title: `${first} Vlog`, suffix: "vlog", subscribers: "3,1 rb subscriber" },
    { title: `${first} Belajar`, suffix: "belajar", subscribers: "850 subscriber" },
  ];
  return variants.map((v, i) => ({
    optionId: CHANNEL_OPTION_IDS[i]!,
    youtubeChannelId: `UCdemo_${userId}_${i}`,
    title: v.title,
    handle: `@${slug}${v.suffix}`,
    subscribers: v.subscribers,
    thumbnail: `https://i.pravatar.cc/150?u=${encodeURIComponent(`${userId}-${v.suffix}`)}`,
  }));
}
