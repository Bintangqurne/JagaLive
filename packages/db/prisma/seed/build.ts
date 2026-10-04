import { fakerID_ID as faker } from "@faker-js/faker";
import {
  DEFAULT_ACTION_POLICY,
  DEMO_ACCOUNTS,
  PLAN_DEFINITIONS,
  computeSessionStats,
  resolveAction,
  type ActionPolicy,
  type DetectionLayer,
  type ModerationAction,
} from "@jagalive/shared";
import type { Prisma } from "../../src/generated/client";
import { analyze, DEFAULT_GLOBAL_RULES } from "@jagalive/detection";
import {
  BRAND_HANDLES,
  BRAND_TEXTS,
  FALSE_POSITIVE_TEXTS,
  MANUAL_TEXTS,
  SEED_BRAND,
  NORMAL_HANDLES,
  REPUTATION_TEXTS,
  SPAM_HANDLES,
  SPAM_TEXTS,
} from "./samples";

/** Pesan contoh beserta metadata deteksinya (hasil engine, bukan angka karangan). */
interface MessageSample {
  message: string;
  normalized: string;
  layer: DetectionLayer;
  rule: string;
  score: number;
}

/** Jalankan engine pada teks mentah; teks yang ternyata tidak terdeteksi dibuang. */
function detectedSamples(texts: readonly string[], context: Parameters<typeof analyze>[1]): MessageSample[] {
  return texts.flatMap((message) => {
    const result = analyze(message, context);
    if (!result.isSpam || !result.layer || !result.matchedRule) return [];
    return [{ message, normalized: result.normalized, layer: result.layer, rule: result.matchedRule, score: result.score }];
  });
}

const SPAM_SAMPLES = detectedSamples(SPAM_TEXTS, { sensitivity: "NORMAL" });
const REPUTATION_SAMPLES = detectedSamples(REPUTATION_TEXTS, { sensitivity: "NORMAL", authorViolationCount: 7 });
// False positive terjadi saat kreator sempat memakai sensitivitas STRICT.
const FALSE_POSITIVE_SAMPLES = detectedSamples(FALSE_POSITIVE_TEXTS, { sensitivity: "STRICT" });
// Kampanye hitam terhadap produk Raka (perlindungan merek aktif di channel-nya).
const BRAND_SAMPLES = detectedSamples(BRAND_TEXTS, { sensitivity: "NORMAL", brand: { terms: [SEED_BRAND] } });
const MANUAL_SAMPLES: MessageSample[] = MANUAL_TEXTS.map((message) => ({
  message,
  normalized: analyze(message, { sensitivity: "NORMAL" }).normalized,
  layer: "MANUAL",
  rule: "manual: dihapus kreator",
  score: 1,
}));

export const SAMPLE_COUNTS = {
  spam: SPAM_SAMPLES.length,
  reputation: REPUTATION_SAMPLES.length,
  falsePositive: FALSE_POSITIVE_SAMPLES.length,
  manual: MANUAL_SAMPLES.length,
  brand: BRAND_SAMPLES.length,
};

// Bentuk JSON mengikuti actionPolicySchema di @jagalive/shared.
const POLICY_JSON = DEFAULT_ACTION_POLICY as unknown as Prisma.InputJsonValue;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export interface SeedData {
  plans: Prisma.PlanCreateManyInput[];
  users: Prisma.UserCreateManyInput[];
  channels: Prisma.ChannelCreateManyInput[];
  settings: Prisma.ModerationSettingsCreateManyInput[];
  wordLists: Prisma.ChannelWordListCreateManyInput[];
  whitelistedUsers: Prisma.WhitelistedUserCreateManyInput[];
  subscriptions: Prisma.SubscriptionCreateManyInput[];
  transactions: Prisma.TransactionCreateManyInput[];
  globalRules: Prisma.GlobalRuleCreateManyInput[];
  sessions: Prisma.LiveSessionCreateManyInput[];
  logs: Prisma.ModerationLogCreateManyInput[];
  reputations: Prisma.SpammerReputationCreateManyInput[];
  auditLogs: Prisma.AdminAuditLogCreateManyInput[];
}


const planId = (name: string) => `plan_${name.toLowerCase()}`;
const avatar = (key: string) => `https://i.pravatar.cc/150?u=${encodeURIComponent(key)}`;
const ago = (now: Date, ms: number) => new Date(now.getTime() - ms);
const ahead = (now: Date, ms: number) => new Date(now.getTime() + ms);
const pick = <T>(items: readonly T[]): T => faker.helpers.arrayElement(items);
const planByName = (name: string) => {
  const plan = PLAN_DEFINITIONS.find((p) => p.name === name);
  if (!plan) throw new Error(`Paket tidak dikenal: ${name}`);
  return plan;
};

function ytChannelId(): string {
  return `UC${faker.string.alphanumeric({ length: 22 })}`;
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ Filler kreator (untuk tabel admin) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface FillerSpec {
  plan: "Free" | "Pro" | "Business";
  status: "TRIAL" | "ACTIVE" | "PAST_DUE" | "CANCELED";
  cycle: "MONTHLY" | "YEARLY";
  /** Hari sejak periode berjalan dimulai (negatif = periode sudah lewat). */
  periodStartedDaysAgo: number;
  joinedDaysAgo: number;
  userStatus?: "ACTIVE" | "SUSPENDED";
  connection?: "CONNECTED" | "PENDING_MOD" | "ERROR";
  onboardingStep?: number;
  /** Jumlah transaksi PAID historis (termasuk periode berjalan). */
  paidCount: number;
  extraTx?: ("FAILED" | "PENDING" | "REFUNDED")[];
  /** Sudah turun ke Free (berhenti/tak membayar) sekian hari lalu; transaksi historis tetap memakai `plan`. */
  lapsedDaysAgo?: number;
}

const FILLERS: FillerSpec[] = [
  { plan: "Pro", status: "ACTIVE", cycle: "MONTHLY", periodStartedDaysAgo: 9, joinedDaysAgo: 110, paidCount: 4 },
  { plan: "Pro", status: "ACTIVE", cycle: "YEARLY", periodStartedDaysAgo: 100, joinedDaysAgo: 100, paidCount: 1 },
  { plan: "Pro", status: "ACTIVE", cycle: "MONTHLY", periodStartedDaysAgo: 4, joinedDaysAgo: 40, paidCount: 2, extraTx: ["PENDING"] },
  { plan: "Pro", status: "PAST_DUE", cycle: "MONTHLY", periodStartedDaysAgo: 35, joinedDaysAgo: 95, paidCount: 3, extraTx: ["FAILED"], connection: "ERROR" },
  { plan: "Pro", status: "ACTIVE", cycle: "MONTHLY", periodStartedDaysAgo: 18, joinedDaysAgo: 120, paidCount: 2, extraTx: ["REFUNDED"], lapsedDaysAgo: 18 },
  { plan: "Business", status: "ACTIVE", cycle: "YEARLY", periodStartedDaysAgo: 60, joinedDaysAgo: 60, paidCount: 1 },
  { plan: "Business", status: "ACTIVE", cycle: "MONTHLY", periodStartedDaysAgo: 14, joinedDaysAgo: 85, paidCount: 3 },
  { plan: "Free", status: "ACTIVE", cycle: "MONTHLY", periodStartedDaysAgo: 20, joinedDaysAgo: 70, paidCount: 0 },
  { plan: "Free", status: "ACTIVE", cycle: "MONTHLY", periodStartedDaysAgo: 8, joinedDaysAgo: 28, paidCount: 0 },
  { plan: "Free", status: "ACTIVE", cycle: "MONTHLY", periodStartedDaysAgo: 5, joinedDaysAgo: 45, paidCount: 0, userStatus: "SUSPENDED" },
  { plan: "Pro", status: "TRIAL", cycle: "MONTHLY", periodStartedDaysAgo: 2, joinedDaysAgo: 2, paidCount: 0 },
  { plan: "Free", status: "ACTIVE", cycle: "MONTHLY", periodStartedDaysAgo: 1, joinedDaysAgo: 1, paidCount: 0, connection: "PENDING_MOD", onboardingStep: 1 },
];

const CHANNEL_SUFFIX = ["Gaming", "TV", "Official", "Live", "Channel", "Stream", "ID"] as const;
const SESSION_TITLES = [
  "Mabar Mobile Legends Santai",
  "Review HP Gaming Murah",
  "Ngobrol Sambil Ngoding",
  "Push Rank Sampai Subuh",
  "Tanya Jawab Bareng Subscriber",
  "Belajar Edit Video dari Nol",
  "Cerita Horor Malam Jumat",
  "Unboxing Paket Subscriber",
  "Speedrun Game Retro",
  "Live Musik Akustik Request",
  "Nonton Bareng Final Turnamen",
  "Main Game Indie Hidden Gem",
] as const;

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ Builder utama â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export function buildSeedData(now: Date = new Date()): SeedData {
  faker.seed(20_261_002);

  const data: SeedData = {
    plans: [],
    users: [],
    channels: [],
    settings: [],
    wordLists: [],
    whitelistedUsers: [],
    subscriptions: [],
    transactions: [],
    globalRules: [],
    sessions: [],
    logs: [],
    reputations: [],
    auditLogs: [],
  };

  // Paket
  data.plans = PLAN_DEFINITIONS.map((p) => ({ id: planId(p.name), ...p }));

  // Global rules (Â±20% dibuat admin, sisanya bawaan sistem)
  data.globalRules = DEFAULT_GLOBAL_RULES.map((r, i) => ({
    pattern: r.pattern,
    type: r.type,
    effect: r.effect ?? "BLOCK",
    weight: r.weight,
    note: r.note ?? null,
    isActive: true,
    createdBy: i % 5 === 0 ? DEMO_ACCOUNTS.admin.id : null,
    createdAt: ago(now, (120 - (i % 100)) * DAY),
  }));

  // Pengguna demo
  data.users.push(
    {
      id: DEMO_ACCOUNTS.admin.id,
      name: "Admin JagaLive",
      email: DEMO_ACCOUNTS.admin.email,
      image: avatar(DEMO_ACCOUNTS.admin.email),
      role: "ADMIN",
      onboardingStep: 4,
      onboardingCompletedAt: ago(now, 150 * DAY),
      createdAt: ago(now, 150 * DAY),
    },
    {
      id: DEMO_ACCOUNTS.creator.id,
      name: "Raka Pratama",
      email: DEMO_ACCOUNTS.creator.email,
      image: avatar(DEMO_ACCOUNTS.creator.email),
      onboardingStep: 4,
      onboardingCompletedAt: ago(now, 74 * DAY),
      createdAt: ago(now, 75 * DAY),
    },
    {
      id: DEMO_ACCOUNTS.newCreator.id,
      name: "Sari Nasution",
      email: DEMO_ACCOUNTS.newCreator.email,
      image: avatar(DEMO_ACCOUNTS.newCreator.email),
      onboardingStep: 0,
      createdAt: ago(now, 1 * HOUR),
    },
  );

  // Subscription Free untuk kreator baru
  data.subscriptions.push({
    id: "sub_sari",
    userId: DEMO_ACCOUNTS.newCreator.id,
    planId: planId("Free"),
    status: "ACTIVE",
    billingCycle: "MONTHLY",
    currentPeriodStart: ago(now, 1 * HOUR),
    currentPeriodEnd: ahead(now, 30 * DAY - HOUR),
    liveSecondsUsed: 0,
  });

  // â”€â”€ Kreator demo utama: Raka (Pro, sudah onboarding) â”€â”€
  buildDemoCreator(data, now);

  // â”€â”€ Filler kreator â”€â”€
  FILLERS.forEach((spec, i) => buildFiller(data, spec, i + 1, now));

  // Reputasi spammer lintas channel
  buildReputations(data);

  // Audit log admin
  buildAuditLogs(data, now);

  return data;
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ Raka â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const RAKA_PERIOD_START_DAYS_AGO = 12;

function buildDemoCreator(data: SeedData, now: Date): void {
  const userId = DEMO_ACCOUNTS.creator.id;
  const channelId = "ch_raka";

  data.channels.push({
    id: channelId,
    userId,
    youtubeChannelId: "UCrakaPlaysID00000000001",
    title: "RakaPlays ID",
    thumbnail: avatar("rakaplays"),
    connectionStatus: "CONNECTED",
    autoStart: true,
    createdAt: ago(now, 74 * DAY),
  });
  data.settings.push({
    id: "set_raka",
    channelId,
    sensitivity: "NORMAL",
    actionPolicy: POLICY_JSON,
    blockAllLinks: false,
    blockSuspiciousDomains: true,
    simulationMode: false,
    brandProtection: true,
    brandBlockDisparage: true,
    brandBlockComparison: true,
    // Mode Darurat menyala di channel Raka supaya terlihat di demo Live Simulasi.
    emergencyMode: true,
  });
  data.wordLists.push(
    ...(
      [
        [SEED_BRAND, "BRAND"],
        ["kodepromo99", "BLACKLIST"],
        ["topupmurah", "BLACKLIST"],
        ["jasa joki", "BLACKLIST"],
        ["slot inventory", "WHITELIST"],
        ["save slot", "WHITELIST"],
        ["zeus build", "WHITELIST"],
      ] as const
    ).map(([word, type]) => ({ channelId, word, type })),
  );
  data.whitelistedUsers.push(
    { channelId, youtubeUserId: "UCmodSetiaBangDimas00001", displayName: "Dimas Pratama" },
    { channelId, youtubeUserId: "UCmemberSetiaNadia000001", displayName: "Nadia Kusuma" },
  );

  // Langganan Pro bulanan; transaksi bulanan 3x terakhir
  const periodStart = ago(now, RAKA_PERIOD_START_DAYS_AGO * DAY);
  const pro = planByName("Pro");
  const periodSessions = buildRakaSessions(data, now, channelId);
  const liveSecondsUsed = periodSessions
    .filter((s) => (s.startedAt as Date) >= periodStart)
    .reduce((sum, s) => sum + secondsBetween(s), 0);

  data.subscriptions.push({
    id: "sub_raka",
    userId,
    planId: planId("Pro"),
    status: "ACTIVE",
    billingCycle: "MONTHLY",
    currentPeriodStart: periodStart,
    currentPeriodEnd: ahead(periodStart, 30 * DAY),
    liveSecondsUsed,
  });
  for (let n = 0; n < 3; n++) {
    const paidAt = ago(now, (RAKA_PERIOD_START_DAYS_AGO + n * 30) * DAY);
    data.transactions.push(paidTx(`raka_${n}`, userId, "Pro", "MONTHLY", pro.priceMonthly, paidAt));
  }
}

function secondsBetween(s: Prisma.LiveSessionCreateManyInput): number {
  const start = (s.startedAt as Date).getTime();
  const end = (s.endedAt as Date | null | undefined)?.getTime() ?? start;
  return Math.round((end - start) / 1000);
}

function buildRakaSessions(
  data: SeedData,
  now: Date,
  channelId: string,
): Prisma.LiveSessionCreateManyInput[] {
  // 15 sesi dalam 30 hari terakhir; yang ke-8 (indeks 7) adalah "serangan" bot.
  const plannedDaysAgo = [29, 27, 25, 23, 20, 18, 16, 14, 12, 10, 8, 6, 4, 2, 1];
  const attackIndexes = new Set([7, 11]);
  const spammerPool = buildSpammerPool();
  const sessions: Prisma.LiveSessionCreateManyInput[] = [];

  plannedDaysAgo.forEach((daysAgo, i) => {
    const durationMin = faker.number.int({ min: 45, max: 190 });
    const startedAt = new Date(
      ago(now, daysAgo * DAY).getTime() - faker.number.int({ min: 0, max: 6 * HOUR }),
    );
    const endedAt = new Date(startedAt.getTime() + durationMin * MINUTE);
    const sessionId = `ses_raka_${String(i + 1).padStart(2, "0")}`;
    // Dua sesi pertama berjalan dalam mode simulasi (hanya FLAG), lalu kreator beralih ke mode aktif.
    const flagOnly = i < 2;
    const isAttack = attackIndexes.has(i);
    const events = generateSessionLogs({
      sessionId,
      startedAt,
      endedAt,
      policy: DEFAULT_ACTION_POLICY,
      flagOnly,
      attack: isAttack,
      spammerPool,
      targetSpamEvents: isAttack ? faker.number.int({ min: 55, max: 70 }) : faker.number.int({ min: 12, max: 32 }),
      includeExtras: i >= 3,
    });
    data.logs.push(...events.logs);

    const stats = computeSessionStats(events.logs as { action: ModerationAction; undone: boolean }[]);
    sessions.push({
      id: sessionId,
      channelId,
      youtubeVideoId: faker.string.alphanumeric({ length: 11 }),
      liveChatId: `Cg0KC${faker.string.alphanumeric({ length: 24 })}`,
      title: SESSION_TITLES[i % SESSION_TITLES.length]!,
      startedAt,
      endedAt,
      status: "ENDED",
      isSimulated: false,
      seed: faker.number.int({ min: 1, max: 2_000_000_000 }),
      messagesChecked: Math.round(durationMin * faker.number.float({ min: 14, max: 38 })) + events.logs.length,
      ...stats,
    });
  });

  data.sessions.push(...sessions);
  return sessions;
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ Generator log â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface SpammerPersona {
  id: string;
  name: string;
}

function buildSpammerPool(): SpammerPersona[] {
  return Array.from({ length: 60 }, (_, i) => ({
    id: ytChannelId(),
    name: `${SPAM_HANDLES[i % SPAM_HANDLES.length]}${i >= SPAM_HANDLES.length ? ` ${faker.number.int({ min: 2, max: 99 })}` : ""}`,
  }));
}

interface SessionLogOptions {
  sessionId: string;
  startedAt: Date;
  endedAt: Date;
  policy: ActionPolicy;
  flagOnly: boolean;
  attack: boolean;
  spammerPool: SpammerPersona[];
  targetSpamEvents: number;
  includeExtras: boolean;
}

function generateSessionLogs(opts: SessionLogOptions): {
  logs: Prisma.ModerationLogCreateManyInput[];
} {
  const { sessionId, startedAt, endedAt, policy, flagOnly, attack, spammerPool } = opts;
  const spanMs = endedAt.getTime() - startedAt.getTime();
  const logs: Prisma.ModerationLogCreateManyInput[] = [];
  const violations = new Map<string, number>();
  const lastEventAt = new Map<string, number>();

  // Serangan: semua kejadian rapat dalam jendela 4â€“6 menit; sesi biasa menyebar.
  const attackStart = startedAt.getTime() + Math.floor(spanMs * faker.number.float({ min: 0.25, max: 0.7 }));
  const attackWindow = faker.number.int({ min: 4, max: 6 }) * MINUTE;

  const addLog = (
    author: SpammerPersona,
    sample: MessageSample,
    at: number,
    action: Prisma.ModerationLogCreateManyInput["action"],
    extra: Partial<Prisma.ModerationLogCreateManyInput> = {},
  ) => {
    logs.push({
      sessionId,
      youtubeMessageId: `LCC.${faker.string.alphanumeric({ length: 26 })}`,
      authorId: author.id,
      authorName: author.name,
      message: sample.message,
      normalizedMessage: sample.normalized,
      detectionLayer: sample.layer,
      matchedRule: sample.rule,
      score: sample.score,
      action,
      createdAt: new Date(at),
      ...extra,
    });
  };

  let produced = 0;
  while (produced < opts.targetSpamEvents) {
    const author = pick(spammerPool);
    if (violations.has(author.id) && !flagOnly && (violations.get(author.id) ?? 0) >= 3) continue;

    const repeats = faker.helpers.weightedArrayElement([
      { weight: 6, value: 1 },
      { weight: 3, value: 2 },
      { weight: 1, value: 3 },
    ]);
    // Pelanggaran baru satu akun harus selalu sesudah pelanggaran sebelumnya agar eskalasi berurutan.
    let at = Math.max(
      attack
        ? attackStart + faker.number.int({ min: 0, max: attackWindow })
        : startedAt.getTime() + faker.number.int({ min: 2 * MINUTE, max: spanMs - MINUTE }),
      (lastEventAt.get(author.id) ?? 0) + 20_000,
    );

    for (let r = 0; r < repeats && produced < opts.targetSpamEvents; r++) {
      const count = (violations.get(author.id) ?? 0) + 1;
      if (!flagOnly && count > 3) break;
      violations.set(author.id, count);

      const sample =
        count >= 2 && !attack && faker.datatype.boolean(0.5)
          ? pick(REPUTATION_SAMPLES)
          : pick(SPAM_SAMPLES);
      const resolved = resolveAction(policy, count, flagOnly);
      const eventAt = Math.min(at, endedAt.getTime() - 1000);
      addLog(author, sample, eventAt, resolved.action);
      lastEventAt.set(author.id, eventAt);
      produced++;
      at += faker.number.int({ min: 20_000, max: 4 * MINUTE });
    }
  }

  if (opts.includeExtras) {
    // False positive: pesan wajar terjaring. Sebagian dibatalkan (undo), sebagian dilaporkan.
    const fpStatuses = faker.helpers.shuffle(["PENDING", "PENDING", "APPROVED", "REJECTED", "NONE"] as const);
    const fpCount = faker.number.int({ min: 0, max: 2 });
    for (let k = 0; k < fpCount; k++) {
      const sample = pick(FALSE_POSITIVE_SAMPLES);
      const author = { id: ytChannelId(), name: pick(NORMAL_HANDLES) };
      const fpStatus = fpStatuses[k % fpStatuses.length]!;
      addLog(
        author,
        sample,
        startedAt.getTime() + faker.number.int({ min: 3 * MINUTE, max: spanMs - MINUTE }),
        flagOnly ? "FLAG" : "DELETE",
        {
          fpStatus,
          undone: fpStatus === "APPROVED" || (fpStatus === "PENDING" && k === 0),
          // Laporan yang sudah ditinjau admin (untuk notifikasi kreator).
          ...(fpStatus === "APPROVED" || fpStatus === "REJECTED" ? { fpReviewedAt: new Date(endedAt.getTime() + 30 * MINUTE) } : {}),
        },
      );
    }
    // Aksi manual kreator
    if (faker.datatype.boolean(0.4)) {
      const sample = pick(MANUAL_SAMPLES);
      addLog(
        { id: ytChannelId(), name: pick(NORMAL_HANDLES) },
        sample,
        startedAt.getTime() + faker.number.int({ min: 3 * MINUTE, max: spanMs - MINUTE }),
        "DELETE",
      );
    }
    // Kampanye hitam terhadap produk: dihapus tanpa eskalasi (satu pelanggaran per akun).
    const brandCount = faker.number.int({ min: 1, max: 4 });
    for (let k = 0; k < brandCount; k++) {
      addLog(
        { id: ytChannelId(), name: pick(BRAND_HANDLES) },
        pick(BRAND_SAMPLES),
        startedAt.getTime() + faker.number.int({ min: 3 * MINUTE, max: spanMs - MINUTE }),
        flagOnly ? "FLAG" : "DELETE",
      );
    }
  }

  logs.sort((a, b) => (a.createdAt as Date).getTime() - (b.createdAt as Date).getTime());
  return { logs };
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ Filler â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function buildFiller(data: SeedData, spec: FillerSpec, n: number, now: Date): void {
  const key = String(n).padStart(2, "0");
  const userId = `usr_f${key}`;
  const name = faker.person.fullName();
  const email = `kreator${key}@example.com`;
  const plan = planByName(spec.plan);
  const periodStart = ago(now, spec.periodStartedDaysAgo * DAY);
  const cycleDays = spec.cycle === "YEARLY" ? 365 : 30;

  data.users.push({
    id: userId,
    name,
    email,
    image: avatar(email),
    status: spec.userStatus ?? "ACTIVE",
    onboardingStep: spec.onboardingStep ?? 4,
    onboardingCompletedAt: spec.onboardingStep === undefined ? ago(now, (spec.joinedDaysAgo - 1) * DAY) : null,
    createdAt: ago(now, spec.joinedDaysAgo * DAY),
  });

  // Channel + sesi (hanya statistik, tanpa log) bila onboarding sudah melewati pemilihan channel
  const channelId = `ch_f${key}`;
  const connection = spec.connection ?? "CONNECTED";
  data.channels.push({
    id: channelId,
    userId,
    youtubeChannelId: ytChannelId(),
    title: `${name.split(" ")[0]} ${pick(CHANNEL_SUFFIX)}`,
    thumbnail: avatar(`channel-${email}`),
    connectionStatus: connection,
    autoStart: true,
    createdAt: ago(now, (spec.joinedDaysAgo - 1) * DAY),
  });
  data.settings.push({
    id: `set_f${key}`,
    channelId,
    sensitivity: pick(["RELAXED", "NORMAL", "NORMAL", "STRICT"] as const),
    actionPolicy: POLICY_JSON,
    blockAllLinks: false,
    blockSuspiciousDomains: true,
    simulationMode: false,
  });

  let liveSecondsUsed = 0;
  if (connection === "CONNECTED") {
    const sessionCount = spec.plan === "Free" ? faker.number.int({ min: 1, max: 2 }) : faker.number.int({ min: 2, max: 5 });
    for (let s = 0; s < sessionCount; s++) {
      const daysAgo = faker.number.int({ min: 1, max: Math.min(spec.joinedDaysAgo - 1, 29) || 1 });
      const startedAt = ago(now, daysAgo * DAY + faker.number.int({ min: 0, max: 8 * HOUR }));
      const durationMin = faker.number.int({ min: 30, max: 210 });
      const endedAt = new Date(startedAt.getTime() + durationMin * MINUTE);
      const spam = faker.number.int({ min: 4, max: 70 });
      const timedOut = Math.floor(spam * 0.12);
      const banned = Math.floor(spam * 0.05);
      const session: Prisma.LiveSessionCreateManyInput = {
        id: `ses_f${key}_${s + 1}`,
        channelId,
        youtubeVideoId: faker.string.alphanumeric({ length: 11 }),
        liveChatId: `Cg0KC${faker.string.alphanumeric({ length: 24 })}`,
        title: pick(SESSION_TITLES),
        startedAt,
        endedAt,
        status: "ENDED",
        seed: faker.number.int({ min: 1, max: 2_000_000_000 }),
        messagesChecked: Math.round(durationMin * faker.number.float({ min: 10, max: 45 })),
        spamDeleted: spam,
        usersTimedOut: timedOut,
        usersBanned: banned,
      };
      data.sessions.push(session);
      if (startedAt >= periodStart) liveSecondsUsed += secondsBetween(session);
    }
  }

  data.subscriptions.push({
    id: `sub_f${key}`,
    userId,
    planId: planId(spec.lapsedDaysAgo !== undefined ? "Free" : spec.plan),
    status: spec.status,
    billingCycle: spec.lapsedDaysAgo !== undefined ? "MONTHLY" : spec.cycle,
    currentPeriodStart: periodStart,
    currentPeriodEnd:
      spec.status === "TRIAL" ? ahead(periodStart, 7 * DAY) : ahead(periodStart, cycleDays * DAY),
    liveSecondsUsed,
    ...(spec.lapsedDaysAgo !== undefined
      ? { lapsedAt: ago(now, spec.lapsedDaysAgo * DAY), lapsedFromPlan: spec.plan }
      : {}),
  });

  // Transaksi PAID historis, mundur per periode dari periode berjalan
  const price = spec.cycle === "YEARLY" ? plan.priceYearly : plan.priceMonthly;
  for (let p = 0; p < spec.paidCount; p++) {
    const paidAt = ago(now, spec.periodStartedDaysAgo * DAY + p * cycleDays * DAY);
    const isRefundedTarget = p === 0 && spec.extraTx?.includes("REFUNDED");
    data.transactions.push({
      ...paidTx(`f${key}_${p}`, userId, spec.plan, spec.cycle, price, paidAt),
      ...(isRefundedTarget ? { status: "REFUNDED" as const, refundedAt: ahead(paidAt, 2 * DAY) } : {}),
    });
  }
  for (const kind of spec.extraTx ?? []) {
    if (kind === "REFUNDED") continue;
    data.transactions.push({
      id: `trx_f${key}_${kind.toLowerCase()}`,
      userId,
      planId: planId(spec.plan),
      orderId: orderId(`F${key}${kind[0]}`, ago(now, 2 * DAY)),
      amount: price,
      billingCycle: spec.cycle,
      status: kind,
      paymentMethod: kind === "FAILED" ? "VA_BCA" : null,
      createdAt: ago(now, kind === "PENDING" ? 2 * HOUR : 3 * DAY),
    });
  }
}

function orderId(key: string, at: Date): string {
  const d = at.toISOString().slice(0, 10).replaceAll("-", "");
  return `JL-${d}-${key.toUpperCase().replaceAll("_", "")}`;
}

function paidTx(
  key: string,
  userId: string,
  planName: string,
  cycle: "MONTHLY" | "YEARLY",
  amount: number,
  paidAt: Date,
): Prisma.TransactionCreateManyInput {
  return {
    id: `trx_${key}`,
    userId,
    planId: planId(planName),
    orderId: orderId(key, paidAt),
    amount,
    billingCycle: cycle,
    status: "PAID",
    paymentMethod: pick(["QRIS", "QRIS", "GOPAY", "VA_BCA", "VA_MANDIRI", "OVO"] as const),
    createdAt: new Date(paidAt.getTime() - 5 * MINUTE),
    paidAt,
  };
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ Reputasi & audit â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function buildReputations(data: SeedData): void {
  const perAuthor = new Map<string, { count: number; last: Date }>();
  for (const log of data.logs) {
    if (log.fpStatus === "APPROVED" || log.detectionLayer === "MANUAL") continue;
    if (log.action === "FLAG") continue;
    const prev = perAuthor.get(log.authorId);
    const at = log.createdAt as Date;
    perAuthor.set(log.authorId, {
      count: (prev?.count ?? 0) + 1,
      last: prev && prev.last > at ? prev.last : at,
    });
  }
  for (const [youtubeUserId, { count, last }] of perAuthor) {
    // Spammer aktif di channel lain juga, jadi total lintas channel lebih besar.
    data.reputations.push({
      youtubeUserId,
      violationCount: count + faker.number.int({ min: 0, max: 9 }),
      lastSeenAt: last,
    });
  }
}

function buildAuditLogs(data: SeedData, now: Date): void {
  const adminId = DEMO_ACCOUNTS.admin.id;
  const suspended = data.users.find((u) => u.status === "SUSPENDED");
  const refunded = data.transactions.find((t) => t.status === "REFUNDED");
  const entries: { daysAgo: number; action: string; target: string; metadata?: Prisma.InputJsonValue }[] = [
    { daysAgo: 40, action: "rule.create", target: "gacor", metadata: { type: "KEYWORD" } },
    { daysAgo: 33, action: "rule.create", target: "wd\\s*(cepat|lancar|langsung)", metadata: { type: "REGEX" } },
    { daysAgo: 28, action: "plan.update", target: "Pro", metadata: { field: "priceMonthly", from: 89_000, to: 99_000 } },
    { daysAgo: 21, action: "rule.create", target: "dewaslot88.vip", metadata: { type: "DOMAIN" } },
    { daysAgo: 14, action: "user.suspend", target: suspended?.id ?? "usr_f10", metadata: { reason: "Pelanggaran ToS" } },
    { daysAgo: 9, action: "fp.approve", target: "slot inventory", metadata: { effect: "ALLOW" } },
    { daysAgo: 6, action: "transaction.refund", target: refunded?.id ?? "trx_f05_0", metadata: { reason: "Permintaan pelanggan" } },
    { daysAgo: 3, action: "rule.disable", target: "cuan", metadata: { reason: "Terlalu banyak false positive" } },
    { daysAgo: 1, action: "user.change-plan", target: "usr_f11", metadata: { from: "Free", to: "Pro", note: "Trial 7 hari" } },
  ];
  data.auditLogs = entries.map((e, i) => ({
    id: `aud_${String(i + 1).padStart(2, "0")}`,
    adminId,
    action: e.action,
    target: e.target,
    metadata: e.metadata ?? undefined,
    createdAt: ago(now, e.daysAgo * DAY),
  }));
}

export { DEMO_ACCOUNTS };
