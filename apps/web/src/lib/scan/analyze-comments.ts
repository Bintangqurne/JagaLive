import {
  analyze,
  CALL_TO_ACTION,
  combineScore,
  contextText,
  foldUnicode,
  isDiscussion,
  PLAY_CONTEXT,
  siteBrands,
  STORY,
  STRONG_PROMO,
  WEAK_PROMO,
  type AnalysisResult,
  type Signal,
} from "@jagalive/detection";

/**
 * Analisis komentar satu video YouTube untuk halaman publik "Cek Video" (/cek):
 * 1. Judol: tiap komentar dinilai mesin deteksi JagaLive (sama dengan Live Simulasi).
 * 2. Komentar terkoordinasi (indikasi buzzer): sinyal dari riset text mining buzzer kami (Social-Mesh), yang bisa
 *    dihitung dari komentar satu video: teks sama/hampir sama dari banyak akun berbeda (coord_share, co_text),
 *    muncul berdekatan waktunya (max_burst_5min), akun yang mengulang komentarnya (duplicate_ratio), serta ciri akun
 *    (umur channel, belum punya video, handle berakhiran deret angka).
 *
 * Hasilnya indikasi, bukan vonis: setiap temuan membawa alasannya supaya bisa diperiksa sendiri.
 */

export interface ScanComment {
  id: string;
  authorName: string;
  authorChannelId?: string;
  text: string;
  /** ISO 8601. */
  publishedAt: string;
  likeCount?: number;
  isReply?: boolean;
}

/** Data channel komentator (opsional, dari channels.list). */
export interface ScanAuthor {
  channelId: string;
  /** ISO 8601, tanggal channel dibuat. */
  createdAt?: string;
  videoCount?: number;
}

export interface FlaggedComment {
  id: string;
  authorName: string;
  authorChannelId?: string;
  text: string;
  publishedAt: string;
  score: number;
  reasons: string[];
}

export interface CoordinatedCluster {
  /** Contoh teks (komentar pertama dalam kelompok). */
  sample: string;
  comments: number;
  authors: number;
  /** Rentang waktu kemunculan, menit. */
  spanMinutes: number;
  /** Mayoritas komentarnya judol: kampanye spam judol, bukan opini. */
  judol: boolean;
  /** Nama situs yang sama-sama disebut; kosong bila kelompoknya berdasarkan kemiripan teks. */
  site?: string;
  reasons: string[];
  members: { id: string; authorName: string; authorChannelId?: string; text: string; publishedAt: string; accountFlags: string[] }[];
}

export interface RepeatAuthor {
  authorName: string;
  authorChannelId?: string;
  comments: number;
  sample: string;
  /** ID semua komentar kembar akun ini (untuk dihapus pemilik video). */
  commentIds: string[];
}

export type CoordinationLevel = "rendah" | "sedang" | "tinggi";

export interface ScanReport {
  totalComments: number;
  uniqueAuthors: number;
  judol: {
    count: number;
    share: number;
    /** Maksimal MAX_LISTED komentar dengan skor tertinggi, untuk ditampilkan. */
    comments: FlaggedComment[];
    /** ID semua komentar judol (untuk "hapus semua judol" oleh pemilik video). */
    commentIds: string[];
    topReasons: { reason: string; count: number }[];
  };
  coordination: {
    level: CoordinationLevel;
    /** Porsi komentar (non-judol) yang masuk kelompok terkoordinasi. */
    share: number;
    clusters: CoordinatedCluster[];
    repeatAuthors: RepeatAuthor[];
    summary: string;
  };
}

/** Komentar pendek/umum ("mantap bang", "first") wajar kembar; hanya komentar sepanjang ini yang dibandingkan. */
const MIN_TOKENS = 6;
const MIN_CHARS = 30;
/** Kemiripan himpunan kata (Jaccard) agar dua komentar dianggap "hampir sama". */
const NEAR_DUP = 0.75;
/** Minimal akun berbeda dalam satu kelompok. */
const MIN_CLUSTER_AUTHORS = 3;
/** Nama situs berhuruf biasa di komentar yang bukan promosi: baru dianggap pola bila disebut sebanyak ini akun. */
const MIN_MENTION_AUTHORS = 5;
const BURST_MINUTES = 15;
const NEW_ACCOUNT_DAYS = 90;
const MAX_LISTED = 50;

export function normalizeForMatch(text: string): string {
  return foldUnicode(text)
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/@[\p{L}\p{N}._-]+/gu, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Handle seperti @user84721 / nama berakhiran ≥ 4 angka (handle_trailing_digits di riset). */
export function hasTrailingDigits(name: string): boolean {
  return /\d{4,}$/.test(name.replace(/^@/, "").trim());
}

function jaccard(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  let inter = 0;
  const [small, big] = a.size <= b.size ? [a, b] : [b, a];
  for (const t of small) if (big.has(t)) inter++;
  return inter / (a.size + b.size - inter);
}

function minutesBetween(a: string, b: string): number {
  return Math.abs(Date.parse(a) - Date.parse(b)) / 60_000;
}

function authorKey(c: ScanComment): string {
  return c.authorChannelId ?? `name:${c.authorName}`;
}

function accountFlags(c: ScanComment, authors: ReadonlyMap<string, ScanAuthor>, now: number): string[] {
  const flags: string[] = [];
  const info = c.authorChannelId ? authors.get(c.authorChannelId) : undefined;
  if (info?.createdAt) {
    const days = (now - Date.parse(info.createdAt)) / 86_400_000;
    if (days >= 0 && days < NEW_ACCOUNT_DAYS) flags.push(`akun baru (${Math.max(1, Math.round(days))} hari)`);
  }
  if (info?.videoCount === 0) flags.push("belum punya video");
  if (hasTrailingDigits(c.authorName)) flags.push("nama berakhiran deret angka");
  return flags;
}

const PLAIN_BRAND_STRENGTH = 0.7;
/** Penonton yang mengeluhkan spam dengan menyebut nama situsnya. */
const COMPLAINT = /(?<![a-z])(?:spam\w*|bot|buzzer|iklan\w*|promo\w*|lapor\w*|report|hapus\w*|komen\w*|jangan|awas|judi|slot|pisuh\w*)(?![a-z])/;

/**
 * Penilaian judol untuk komentar video (lebih hati-hati daripada live chat, karena hasilnya dibaca publik).
 * Komentar dihitung judol bila mesin deteksi menandainya DAN ada bukti promosi:
 * - nama akun tidak dipakai: nama orang seperti "Soetoto" bisa mirip merek judol;
 * - kata topik saja (judi, slot, togel, bandar) tidak cukup, karena penonton juga membahas dan mengecam judi;
 * - nama situs dengan huruf bergaya ("𝗕𝗘𝗥𝗞𝗔𝗛𝟵𝟵") selalu cukup: penonton biasa tidak menulis nama situs seperti itu;
 * - nama situs berhuruf biasa ("HOKI777") cukup bila ada konteks main/menang dan bukan keluhan;
 * - komentar bernada pembahasan hanya dihitung bila ada ajakan langsung (CALL_TO_ACTION).
 */
export function judolVerdict(text: string): AnalysisResult | null {
  const r = analyze(text, { sensitivity: "NORMAL" });
  const brands = siteBrands(text).filter((b) => b.gambling);
  if (r.isSpam && brands.some((b) => b.styled)) return r;
  const plain = contextText(r.normalized);
  const discussion = isDiscussion(plain);
  if (brands.length > 0 && !discussion && !text.includes("?") && PLAY_CONTEXT.test(foldUnicode(text))) {
    if (r.isSpam) return r;
    const signal: Signal = { layer: "KEYWORD", rule: `nama situs: ${brands[0]!.name}`, strength: PLAIN_BRAND_STRENGTH };
    return { ...r, isSpam: true, score: combineScore([...r.signals, signal]), layer: signal.layer, matchedRule: signal.rule, signals: [signal, ...r.signals] };
  }
  if (!r.isSpam) return null;
  if (STRONG_PROMO.test(plain)) return !discussion || CALL_TO_ACTION.test(plain) ? r : null;
  if (discussion || STORY.test(plain)) return null;
  const disguised = r.signals.some((s) => s.rule === "penyamaran terdeteksi setelah normalisasi");
  return disguised || WEAK_PROMO.test(plain) ? r : null;
}

const REGEX_CHARS = /[\\()[\]|+*?{}^$]/;

/** Alasan yang bisa dibaca orang awam: pola regex tidak ditampilkan mentah. */
export function describeSignal(signal: Signal): string {
  const { layer, rule } = signal;
  if (rule.startsWith("nama akun: ")) return REGEX_CHARS.test(rule) ? "nama akun berpola judol" : `nama akun memuat “${rule.slice(11)}”`;
  if (layer === "REGEX" || REGEX_CHARS.test(rule)) return "kalimat promosi judol";
  if (rule === "penyamaran terdeteksi setelah normalisasi") return "tulisan disamarkan (huruf aneh/angka/spasi)";
  if (layer === "KEYWORD" && !rule.includes(":")) return `kata “${rule}”`;
  return rule;
}

class UnionFind {
  private parent: number[];
  constructor(n: number) {
    this.parent = Array.from({ length: n }, (_, i) => i);
  }
  find(x: number): number {
    while (this.parent[x] !== x) {
      this.parent[x] = this.parent[this.parent[x]!]!;
      x = this.parent[x]!;
    }
    return x;
  }
  union(a: number, b: number) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent[rb] = ra;
  }
}

export interface AnalyzeOptions {
  /** Channel pemilik video: komentarnya sendiri (promosi, tautan yang diulang) tidak dinilai sebagai judol maupun buzzer. */
  ownerChannelId?: string;
}

export function analyzeComments(
  comments: readonly ScanComment[],
  authorList: readonly ScanAuthor[] = [],
  now = Date.now(),
  options: AnalyzeOptions = {},
): ScanReport {
  const authors = new Map(authorList.map((a) => [a.channelId, a]));
  const uniqueAuthors = new Set(comments.map(authorKey)).size;

  // ── 1. Judol per komentar ──
  const isJudol = new Set<string>();
  const flagged: FlaggedComment[] = [];
  const reasonCount = new Map<string, number>();
  for (const c of comments) {
    if (options.ownerChannelId && c.authorChannelId === options.ownerChannelId) continue;
    const r = judolVerdict(c.text);
    if (!r) continue;
    isJudol.add(c.id);
    const reasons = [...new Set(r.signals.filter((s) => s.strength > 0).sort((a, b) => b.strength - a.strength).map(describeSignal))].slice(0, 3);
    for (const reason of reasons) reasonCount.set(reason, (reasonCount.get(reason) ?? 0) + 1);
    flagged.push({ id: c.id, authorName: c.authorName, authorChannelId: c.authorChannelId, text: c.text, publishedAt: c.publishedAt, score: Math.round(r.score * 100) / 100, reasons });
  }
  // Nama situs yang sudah terbukti dipromosikan banyak akun di video ini: komentar lain yang menyebutnya (ditulis biasa
  // atau dipecah aneh, "Ga r uda hoki") ikut kampanye yang sama, kecuali bernada keluhan atau pertanyaan.
  const promoters = new Map<string, Set<string>>();
  for (const c of comments) {
    if (!isJudol.has(c.id)) continue;
    for (const b of siteBrands(c.text)) if (b.gambling) promoters.set(b.name, (promoters.get(b.name) ?? new Set()).add(authorKey(c)));
  }
  const promotedNames = [...promoters].filter(([name, who]) => name.length >= 7 && who.size >= MIN_CLUSTER_AUTHORS);
  if (promotedNames.length > 0) {
    for (const c of comments) {
      if (isJudol.has(c.id) || (options.ownerChannelId && c.authorChannelId === options.ownerChannelId)) continue;
      const folded = foldUnicode(c.text);
      const compact = folded.replace(/[^a-z0-9]/g, "");
      const hit = promotedNames.find(([name]) => compact.includes(name));
      if (!hit || c.text.includes("?") || COMPLAINT.test(folded) || isDiscussion(contextText(folded)) || STORY.test(folded)) continue;
      const reason = `menyebut “${hit[0]}”, nama yang dipromosikan ${hit[1].size} akun lain`;
      isJudol.add(c.id);
      reasonCount.set(reason, (reasonCount.get(reason) ?? 0) + 1);
      flagged.push({ id: c.id, authorName: c.authorName, authorChannelId: c.authorChannelId, text: c.text, publishedAt: c.publishedAt, score: PLAIN_BRAND_STRENGTH, reasons: [reason] });
    }
  }
  flagged.sort((a, b) => b.score - a.score);

  // ── 2. Kelompok komentar hampir sama dari akun berbeda ──
  const candidates = comments
    .filter((c) => !(options.ownerChannelId && c.authorChannelId === options.ownerChannelId))
    .map((c) => ({ c, norm: normalizeForMatch(c.text) }))
    .filter(({ norm }) => norm.length >= MIN_CHARS)
    .map(({ c, norm }) => ({ c, norm, tokens: new Set(norm.split(" ")) }))
    .filter(({ tokens }) => tokens.size >= MIN_TOKENS);

  const uf = new UnionFind(candidates.length);
  const exact = new Map<string, number>();
  candidates.forEach((x, i) => {
    const seen = exact.get(x.norm);
    if (seen !== undefined) uf.union(seen, i);
    else exact.set(x.norm, i);
  });
  for (let i = 0; i < candidates.length; i++) {
    const a = candidates[i]!;
    for (let j = i + 1; j < candidates.length; j++) {
      const b = candidates[j]!;
      // Batas ukuran: Jaccard ≥ t mustahil bila perbandingan ukuran himpunan < t.
      const ratio = Math.min(a.tokens.size, b.tokens.size) / Math.max(a.tokens.size, b.tokens.size);
      if (ratio < NEAR_DUP) continue;
      if (jaccard(a.tokens, b.tokens) >= NEAR_DUP) uf.union(i, j);
    }
  }
  const groups = new Map<number, typeof candidates>();
  candidates.forEach((x, i) => {
    const root = uf.find(i);
    groups.set(root, [...(groups.get(root) ?? []), x]);
  });

  const clusters: CoordinatedCluster[] = [];
  const repeatAuthors: RepeatAuthor[] = [];
  const toRows = (list: readonly ScanComment[]) =>
    [...list]
      .sort((a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt))
      .map((c) => ({ id: c.id, authorName: c.authorName, authorChannelId: c.authorChannelId, text: c.text, publishedAt: c.publishedAt, accountFlags: accountFlags(c, authors, now) }));

  // Nama yang sama dengan huruf bergaya dari banyak akun: kalimatnya berbeda-beda, jadi tidak tertangkap kemiripan teks.
  const byBrand = new Map<string, ScanComment[]>();
  for (const c of comments) {
    if (options.ownerChannelId && c.authorChannelId === options.ownerChannelId) continue;
    for (const b of siteBrands(c.text)) if (b.styled || b.gambling) byBrand.set(b.name, [...(byBrand.get(b.name) ?? []), c]);
  }
  // "main disquad777" adalah "di squad777" yang ditulis menyambung.
  for (const [name, list] of [...byBrand]) {
    const base = name.startsWith("di") ? byBrand.get(name.slice(2)) : undefined;
    if (!base) continue;
    byBrand.set(name.slice(2), [...new Set([...base, ...list])]);
    byBrand.delete(name);
  }
  const inCampaign = new Set<string>();
  for (const [name, list] of byBrand) {
    const accounts = new Set(list.map(authorKey)).size;
    // Satu-dua penonton wajar menyebut nama situs saat mengeluh. Bila banyak akun mengulang nama yang sama, bisa jadi
    // promosi terselubung ("tolong berantas judi online terutama SQUAD777"): ditampilkan, tetapi tidak dicap judol.
    const promoted = new Set(list.filter((c) => isJudol.has(c.id) || siteBrands(c.text).some((b) => b.styled && b.name === name)).map(authorKey)).size;
    if (promoted < MIN_CLUSTER_AUTHORS && accounts < MIN_MENTION_AUTHORS) continue;
    for (const c of list) inCampaign.add(c.id);
    const rows = toRows(list);
    clusters.push({
      sample: rows[0]!.text.slice(0, 300),
      comments: list.length,
      authors: accounts,
      spanMinutes: Math.round(minutesBetween(rows[0]!.publishedAt, rows.at(-1)!.publishedAt)),
      judol: list.filter((c) => isJudol.has(c.id)).length * 2 > list.length,
      site: name,
      reasons: [`${accounts} akun berbeda menyebut nama “${name}”`],
      members: rows.slice(0, MAX_LISTED),
    });
  }

  for (const members of groups.values()) {
    if (members.length < 2) continue;
    const byAuthor = new Map<string, typeof members>();
    for (const m of members) byAuthor.set(authorKey(m.c), [...(byAuthor.get(authorKey(m.c)) ?? []), m]);

    // Satu akun mengulang komentar yang sama ≥ 3 kali (duplicate_ratio).
    for (const own of byAuthor.values()) {
      if (own.length >= 3)
        repeatAuthors.push({
          authorName: own[0]!.c.authorName,
          authorChannelId: own[0]!.c.authorChannelId,
          comments: own.length,
          sample: own[0]!.c.text.slice(0, 200),
          commentIds: own.map((m) => m.c.id),
        });
    }
    if (byAuthor.size < MIN_CLUSTER_AUTHORS) continue;
    if (members.every((m) => inCampaign.has(m.c.id))) continue;

    const memberRows = toRows(members.map((m) => m.c));
    const spanMinutes = Math.round(minutesBetween(memberRows[0]!.publishedAt, memberRows.at(-1)!.publishedAt));
    const judolMembers = members.filter((m) => isJudol.has(m.c.id)).length;
    const flaggedAccounts = new Set(memberRows.filter((m) => m.accountFlags.length > 0).map((m) => m.authorChannelId ?? m.authorName)).size;

    const reasons = [`${byAuthor.size} akun berbeda menulis komentar yang sama atau hampir sama`];
    if (spanMinutes <= BURST_MINUTES) reasons.push(`semuanya muncul dalam ${Math.max(1, spanMinutes)} menit`);
    if (flaggedAccounts > 0) reasons.push(`${flaggedAccounts} dari ${byAuthor.size} akun punya ciri akun ganda/baru`);

    clusters.push({
      sample: memberRows[0]!.text.slice(0, 300),
      comments: members.length,
      authors: byAuthor.size,
      spanMinutes,
      judol: judolMembers * 2 > members.length,
      reasons,
      members: memberRows.slice(0, MAX_LISTED),
    });
  }
  clusters.sort((a, b) => b.authors - a.authors || a.spanMinutes - b.spanMinutes);
  repeatAuthors.sort((a, b) => b.comments - a.comments);

  // ── 3. Ringkasan tingkat koordinasi (porsi dihitung dari komentar non-judol) ──
  const opinion = clusters.filter((c) => !c.judol);
  const mentions = opinion.filter((c) => c.site);
  const uniform = opinion.length - mentions.length;
  const campaigns = clusters.filter((c) => c.judol);
  const coordinated = new Set(opinion.flatMap((c) => c.members.map((m) => m.id))).size;
  const nonJudolTotal = Math.max(1, comments.length - isJudol.size);
  const share = coordinated / nonJudolTotal;
  const strong = opinion.some((c) => c.authors >= 5 && c.spanMinutes <= BURST_MINUTES) || campaigns.some((c) => c.authors >= 5);
  const level: CoordinationLevel = share >= 0.1 || strong ? "tinggi" : clusters.length > 0 || repeatAuthors.length > 0 ? "sedang" : "rendah";
  const found = [
    campaigns.length ? `${campaigns.length} kampanye promosi judol dari banyak akun` : "",
    mentions.length ? `${mentions.length} nama situs yang disebut banyak akun (bisa jadi promosi terselubung)` : "",
    uniform ? `${uniform} kelompok komentar seragam dari banyak akun (${(Math.round(share * 1000) / 10).toLocaleString("id-ID")}% komentar non-judol)` : "",
    repeatAuthors.length ? `${repeatAuthors.length} akun mengulang komentar yang sama` : "",
  ].filter(Boolean);
  const summary = found.length ? `Ditemukan ${found.join(", ")}.` : "Tidak ditemukan pola komentar seragam dari banyak akun.";

  return {
    totalComments: comments.length,
    uniqueAuthors,
    judol: {
      count: isJudol.size,
      share: comments.length ? isJudol.size / comments.length : 0,
      comments: flagged.slice(0, MAX_LISTED),
      commentIds: flagged.map((f) => f.id),
      topReasons: [...reasonCount].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count).slice(0, 6),
    },
    coordination: { level, share, clusters: clusters.slice(0, 20), repeatAuthors: repeatAuthors.slice(0, 20), summary },
  };
}
