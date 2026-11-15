import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Biaya kuota YouTube Data API v3 per panggilan (developers.google.com/youtube/v3/determine_quota_cost).
 * Kuota bawaan proyek Google Cloud: 10.000 unit per hari, direset tengah malam waktu Pasifik.
 */
export const QUOTA_COST = {
  "channels.list": 1,
  "videos.list": 1,
  "liveBroadcasts.list": 1,
  "liveChatMessages.list": 5,
  "liveChatMessages.delete": 20,
  "liveChatBans.insert": 200,
  "liveChatBans.delete": 200,
} as const;

export type QuotaMethod = keyof typeof QUOTA_COST;

/** Tanggal kuota (YYYY-MM-DD) di zona waktu Pasifik. */
export function quotaDay(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(now);
}

/**
 * Pencatat pemakaian kuota per hari, disimpan ke berkas supaya bertahan saat worker dinyalakan ulang.
 * Ini perkiraan dari sisi worker; angka resmi ada di Google Cloud Console (APIs & Services → Quotas).
 */
export class QuotaTracker {
  private day: string;
  private used = 0;

  constructor(
    readonly budget: number,
    private readonly file: string | null,
    private readonly now: () => Date = () => new Date(),
  ) {
    this.day = quotaDay(now());
  }

  async load(): Promise<void> {
    if (!this.file) return;
    try {
      const data = JSON.parse(await readFile(this.file, "utf8")) as { day?: string; used?: number };
      if (data.day === this.day && typeof data.used === "number") this.used = data.used;
    } catch {
      // belum ada catatan
    }
  }

  private rollover(): void {
    const today = quotaDay(this.now());
    if (today !== this.day) {
      this.day = today;
      this.used = 0;
    }
  }

  get remaining(): number {
    this.rollover();
    return Math.max(0, this.budget - this.used);
  }

  get usedToday(): number {
    this.rollover();
    return this.used;
  }

  canAfford(method: QuotaMethod, times = 1): boolean {
    return this.remaining >= QUOTA_COST[method] * times;
  }

  /** Catat satu panggilan. Panggilan yang gagal tetap dihitung: YouTube juga membebankannya. */
  async spend(method: QuotaMethod): Promise<void> {
    this.rollover();
    this.used += QUOTA_COST[method];
    if (!this.file) return;
    await mkdir(path.dirname(this.file), { recursive: true });
    await writeFile(this.file, JSON.stringify({ day: this.day, used: this.used }), "utf8");
  }
}
