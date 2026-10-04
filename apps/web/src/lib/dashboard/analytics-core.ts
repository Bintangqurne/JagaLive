/** Agregasi analitik log moderasi (murni, tanpa database). Semua waktu dikelompokkan menurut WIB. */

const TZ = "Asia/Jakarta";
const DAY_MS = 86_400_000;

export interface AnalyticsLog {
  createdAt: Date;
  sessionId: string;
  authorName: string;
  layer: string;
  rule: string | null;
  action: "FLAG" | "DELETE" | "TIMEOUT" | "BAN";
  undone: boolean;
  fpStatus: "NONE" | "PENDING" | "APPROVED" | "REJECTED";
}

export interface DailyPoint {
  date: string;
  label: string;
  DELETE: number;
  TIMEOUT: number;
  BAN: number;
  FLAG: number;
}

export interface AnalyticsData {
  days: number;
  totals: {
    detected: number;
    /** Benar-benar dihapus (bukan FLAG, tidak di-undo). */
    removed: number;
    sessions: number;
    reported: number;
    /** Persen pesan terdeteksi yang dilaporkan salah deteksi (satu desimal). */
    reportRate: number;
  };
  daily: DailyPoint[];
  /** 24 titik (jam WIB 0–23): jumlah deteksi. */
  hours: { hour: number; label: string; count: number }[];
  peakHour: { hour: number; count: number } | null;
  layers: { layer: string; count: number }[];
  patterns: { pattern: string; layer: string; count: number }[];
  offenders: { authorName: string; count: number }[];
}

const dateKey = new Intl.DateTimeFormat("en-CA", { timeZone: TZ });
const shortDate = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", timeZone: TZ });
const hourOf = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: TZ });

/** Jam WIB (0–23) dari sebuah waktu. */
export function wibHour(date: Date): number {
  return Number(hourOf.format(date)) % 24;
}

export function aggregateAnalytics(logs: readonly AnalyticsLog[], now: Date, days = 30): AnalyticsData {
  const since = now.getTime() - days * DAY_MS;
  const inRange = logs.filter((l) => l.createdAt.getTime() >= since && l.createdAt.getTime() <= now.getTime());

  const daily = new Map<string, DailyPoint>();
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(now.getTime() - i * DAY_MS);
    daily.set(dateKey.format(day), { date: dateKey.format(day), label: shortDate.format(day), DELETE: 0, TIMEOUT: 0, BAN: 0, FLAG: 0 });
  }

  const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, label: `${String(hour).padStart(2, "0")}.00`, count: 0 }));
  const layers = new Map<string, number>();
  const patterns = new Map<string, { pattern: string; layer: string; count: number }>();
  const offenders = new Map<string, number>();
  const sessions = new Set<string>();
  let removed = 0;
  let reported = 0;

  for (const log of inRange) {
    const point = daily.get(dateKey.format(log.createdAt));
    if (point) point[log.action]++;
    hours[wibHour(log.createdAt)]!.count++;
    layers.set(log.layer, (layers.get(log.layer) ?? 0) + 1);
    if (log.rule) {
      const key = `${log.layer}:${log.rule}`;
      const entry = patterns.get(key) ?? { pattern: log.rule, layer: log.layer, count: 0 };
      entry.count++;
      patterns.set(key, entry);
    }
    offenders.set(log.authorName, (offenders.get(log.authorName) ?? 0) + 1);
    sessions.add(log.sessionId);
    if (!log.undone && log.action !== "FLAG") removed++;
    if (log.fpStatus !== "NONE") reported++;
  }

  const peak = hours.reduce((best, h) => (h.count > best.count ? h : best), { hour: 0, count: 0, label: "" });
  return {
    days,
    totals: {
      detected: inRange.length,
      removed,
      sessions: sessions.size,
      reported,
      reportRate: inRange.length === 0 ? 0 : Math.round((reported / inRange.length) * 1000) / 10,
    },
    daily: [...daily.values()],
    hours,
    peakHour: peak.count > 0 ? { hour: peak.hour, count: peak.count } : null,
    layers: [...layers.entries()].map(([layer, count]) => ({ layer, count })).sort((a, b) => b.count - a.count),
    patterns: [...patterns.values()].sort((a, b) => b.count - a.count).slice(0, 8),
    offenders: [...offenders.entries()].map(([authorName, count]) => ({ authorName, count })).sort((a, b) => b.count - a.count).slice(0, 5),
  };
}

// ───────────────────────────── CSV ─────────────────────────────

/** Sel CSV aman: kutip bila perlu dan netralkan "formula injection" (=, +, -, @) di spreadsheet. */
export function csvCell(value: string | number | boolean | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export interface CsvLog {
  createdAt: Date;
  sessionTitle: string;
  authorName: string;
  message: string;
  layer: string;
  rule: string | null;
  score: number;
  action: string;
  undone: boolean;
  fpStatus: string;
}

export const CSV_HEADER = ["Waktu (UTC)", "Sesi", "Pengirim", "Pesan", "Layer", "Aturan", "Skor", "Tindakan", "Dibatalkan", "Laporan salah deteksi"];

/** CSV UTF-8 dengan BOM (agar Excel membaca huruf non-ASCII dengan benar) dan akhir baris CRLF. */
export function buildLogsCsv(rows: readonly CsvLog[]): string {
  const lines = [CSV_HEADER.map(csvCell).join(",")];
  for (const r of rows) {
    lines.push(
      [r.createdAt.toISOString(), r.sessionTitle, r.authorName, r.message, r.layer, r.rule, r.score.toFixed(2), r.action, r.undone ? "ya" : "tidak", r.fpStatus]
        .map(csvCell)
        .join(","),
    );
  }
  return `﻿${lines.join("\r\n")}\r\n`;
}
