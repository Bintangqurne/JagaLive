/**
 * Data DUMMY untuk halaman Status Sistem (belum ada pemantauan infrastruktur sungguhan).
 * Deterministik supaya tampilan stabil antar render.
 */

export interface ServiceStatus {
  name: string;
  description: string;
  status: "operational" | "degraded";
  uptime: string;
  latencyMs: number;
}

export const SERVICES: ServiceStatus[] = [
  { name: "Aplikasi web", description: "Next.js di Vercel", status: "operational", uptime: "99,98%", latencyMs: 112 },
  { name: "Database", description: "PostgreSQL (Neon)", status: "operational", uptime: "99,99%", latencyMs: 18 },
  { name: "Mesin deteksi", description: "Aturan + skor gabungan", status: "operational", uptime: "100%", latencyMs: 4 },
  { name: "Aliran live (SSE)", description: "Live Simulasi", status: "operational", uptime: "99,92%", latencyMs: 240 },
  { name: "Gateway pembayaran", description: "Simulasi (tanpa uang sungguhan)", status: "operational", uptime: "100%", latencyMs: 1200 },
  { name: "Integrasi YouTube", description: "Belum aktif pada versi demo", status: "degraded", uptime: "—", latencyMs: 0 },
];

export interface TrafficPoint {
  label: string;
  requests: number;
  latency: number;
}

/** 24 jam terakhir, titik per jam. Pola harian: ramai di malam hari (jam live). */
export function trafficSeries(): TrafficPoint[] {
  return Array.from({ length: 24 }, (_, hour) => {
    const evening = Math.exp(-Math.pow((hour - 20.5) / 3.2, 2));
    const noon = 0.35 * Math.exp(-Math.pow((hour - 12.5) / 2.5, 2));
    const requests = Math.round(120 + 880 * evening + 300 * noon + ((hour * 37) % 23));
    return { label: `${String(hour).padStart(2, "0")}.00`, requests, latency: Math.round(95 + requests * 0.035 + ((hour * 13) % 9)) };
  });
}

export const SYSTEM_METRICS = [
  { label: "Permintaan 24 jam", value: "18.420" },
  { label: "Latensi p95", value: "184 ms" },
  { label: "Tingkat galat", value: "0,12%" },
  { label: "Sesi live aktif", value: "3" },
];

export const SYSTEM_EVENTS = [
  { at: "Hari ini, 21.14", text: "Lonjakan serangan bot terdeteksi di 2 channel, ditangani otomatis." },
  { at: "Hari ini, 08.02", text: "Cadangan database harian selesai (2,1 GB)." },
  { at: "Kemarin, 23.40", text: "Latensi aliran live naik sesaat ke 610 ms, kembali normal dalam 4 menit." },
  { at: "2 hari lalu", text: "Rilis v0.4: aturan deteksi dimuat dari database." },
];
