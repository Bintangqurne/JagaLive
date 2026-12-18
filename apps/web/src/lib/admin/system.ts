import "server-only";

import { prisma } from "@jagalive/db";
import { authHeader as mlAuthHeader } from "@jagalive/engine";

import { requireAdmin } from "@/lib/auth/dal";
import { isDemoAdmin } from "@/lib/auth/demo";
import { midtransConfigured } from "@/lib/billing/midtrans";
import { WORKER_ONLINE_MS } from "@/lib/live/youtube";

import { hourlySeries, type HourPoint } from "./system-core";

/** Keadaan sistem yang sungguhan: dibaca dari database dan diperiksa langsung ke layanan terkait saat halaman dibuka. */

const DAY_MS = 86_400_000;
const PROBE_TIMEOUT_MS = 1_500;

export type ServiceState = "ok" | "off" | "down";

export interface ServiceStatus {
  name: string;
  description: string;
  state: ServiceState;
  detail: string;
}

export interface SystemOverview {
  metrics: { label: string; description: string; value: string; hint: string }[];
  hourly: HourPoint[];
  services: ServiceStatus[];
  events: { at: string; text: string }[];
}

const number = (n: number) => n.toLocaleString("id-ID");

async function databaseStatus(): Promise<ServiceStatus> {
  const started = performance.now();
  await prisma.$queryRaw`SELECT 1`;
  const ms = Math.max(1, Math.round(performance.now() - started));
  const host = (() => {
    try {
      return new URL(process.env.DATABASE_URL ?? "").hostname;
    } catch {
      return "";
    }
  })();
  return { name: "Database", description: /neon\.tech$/.test(host) ? "PostgreSQL (Neon)" : "PostgreSQL", state: "ok", detail: `${ms} ms` };
}

async function modelStatus(): Promise<ServiceStatus> {
  const base = process.env.JUDOL_ML_URL?.trim().replace(/\/+$/, "");
  const service = { name: "Model AI judol", description: "Layanan Python lokal" };
  if (!base) return { ...service, state: "off", detail: "Memakai penilai bawaan" };
  try {
    const response = await fetch(`${base}/health`, {
      headers: mlAuthHeader(process.env.JUDOL_ML_TOKEN),
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      cache: "no-store",
    });
    return response.ok ? { ...service, state: "ok", detail: "Siap" } : { ...service, state: "down", detail: `Galat ${response.status}` };
  } catch {
    return { ...service, state: "down", detail: "Tidak menjawab; memakai penilai bawaan" };
  }
}

export async function getSystemOverview(now = new Date()): Promise<SystemOverview> {
  const viewer = await requireAdmin();
  const since = new Date(now.getTime() - DAY_MS);

  const [database, model, sessions, active, detections, heartbeat, connections, rules, ended] = await Promise.all([
    databaseStatus(),
    modelStatus(),
    prisma.liveSession.aggregate({ where: { startedAt: { gte: since } }, _count: true, _sum: { messagesChecked: true, spamDeleted: true } }),
    prisma.liveSession.count({ where: { status: "ACTIVE" } }),
    prisma.moderationLog.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true }, take: 20_000 }),
    prisma.workerHeartbeat.findFirst({ orderBy: { lastSeenAt: "desc" }, select: { lastSeenAt: true, state: true, quotaUsed: true, quotaBudget: true } }),
    prisma.youtubeConnection.count(),
    prisma.globalRule.count({ where: { isActive: true } }),
    prisma.liveSession.findMany({
      where: { status: "ENDED", endedAt: { not: null } },
      orderBy: { endedAt: "desc" },
      take: 5,
      select: { title: true, isSimulated: true, endedAt: true, messagesChecked: true, spamDeleted: true, channel: { select: { title: true, user: { select: { googleId: true } } } } },
    }),
  ]);

  const workerOnline =
    heartbeat !== null && heartbeat.state !== "OFFLINE" && heartbeat.state !== "ERROR" && now.getTime() - heartbeat.lastSeenAt.getTime() <= WORKER_ONLINE_MS;
  const services: ServiceStatus[] = [
    { name: "Aplikasi web", description: "Next.js", state: "ok", detail: "Berjalan" },
    database,
    { name: "Mesin deteksi", description: "Aturan global aktif", state: rules > 0 ? "ok" : "down", detail: `${number(rules)} aturan` },
    model,
    workerOnline
      ? { name: "Worker YouTube", description: "Pemantau live chat", state: "ok", detail: `${number(heartbeat.quotaUsed)} / ${number(heartbeat.quotaBudget)} unit` }
      : { name: "Worker YouTube", description: "Pemantau live chat", state: "down", detail: "Offline" },
    {
      name: "Integrasi YouTube",
      description: "Channel yang memberi izin",
      state: process.env.GOOGLE_CLIENT_ID ? "ok" : "off",
      detail: process.env.GOOGLE_CLIENT_ID ? `${number(connections)} channel` : "Belum dikonfigurasi",
    },
    midtransConfigured()
      ? { name: "Pembayaran", description: "Midtrans", state: "ok", detail: "Sandbox" }
      : { name: "Pembayaran", description: "Tanpa uang sungguhan", state: "off", detail: "Simulasi" },
  ];

  return {
    metrics: [
      { label: "Pesan diperiksa", description: "Pesan live chat dari sesi yang dimulai dalam 24 jam terakhir.", value: number(sessions._sum.messagesChecked ?? 0), hint: "24 jam terakhir" },
      { label: "Spam terdeteksi", description: "Pesan yang ditandai, dihapus, di-timeout, atau di-ban.", value: number(detections.length), hint: "24 jam terakhir" },
      { label: "Sesi live", description: "Sesi yang dimulai dalam 24 jam terakhir.", value: number(sessions._count), hint: "24 jam terakhir" },
      { label: "Sesi live aktif", description: "Sesi yang sedang dipantau saat ini.", value: number(active), hint: "saat ini" },
    ],
    hourly: hourlySeries(detections.map((d) => d.createdAt), now),
    services,
    events: ended.map((s) => {
      const hidden = isDemoAdmin(viewer.id) && s.channel.user.googleId !== null;
      const where = hidden ? "akun asli" : s.channel.title;
      const what = s.isSimulated ? "Live Simulasi" : "Siaran YouTube";
      return {
        at: s.endedAt!.toISOString(),
        text: `${what} di ${where} selesai: ${number(s.messagesChecked)} pesan diperiksa, ${number(s.spamDeleted)} dihapus.`,
      };
    }),
  };
}
