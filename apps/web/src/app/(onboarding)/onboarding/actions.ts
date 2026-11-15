"use server";

import { prisma } from "@jagalive/db";
import { ACTION_POLICY_PRESETS } from "@jagalive/shared";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireCreator } from "@/lib/auth/dal";
import {
  CHANNEL_OPTION_IDS,
  filterFormSchema,
  parseWordList,
  sampleChannels,
  type FilterFormValues,
} from "@/lib/onboarding";
import { checkYoutubeAccess, listMyChannels, YoutubeConnectionError, type ConnectionCheck } from "@/lib/youtube/connection";

export type ActionResult = { ok: true } | { ok: false; error: string };

export type { ConnectionCheck };

export type ConnectionResult =
  | { ok: true; connected: boolean; checks: ConnectionCheck[] }
  | { ok: false; error: string };

/** Kreator yang sudah memberi izin YouTube memakai channel sungguhan; akun demo memakai channel contoh. */
async function hasYoutubeConnection(userId: string): Promise<boolean> {
  return (await prisma.youtubeConnection.count({ where: { userId } })) > 0;
}

const LANJUT = { ok: true } as const;
const fail = (error: string): ActionResult => ({ ok: false, error });

/** Naikkan kemajuan wizard (tidak pernah menurun). */
async function advanceTo(userId: string, current: number, step: number) {
  if (step > current) await prisma.user.update({ where: { id: userId }, data: { onboardingStep: step } });
}

async function getOwnChannel(userId: string) {
  return prisma.channel.findFirst({ where: { userId }, orderBy: { createdAt: "asc" } });
}

/** Langkah 1: pilih channel. Kepemilikan dianggap terverifikasi karena daftar berasal dari akun pengguna (simulasi). */
export async function selectChannel(optionId: string): Promise<ActionResult> {
  const user = await requireCreator();
  if (user.onboardingCompletedAt) return fail("Onboarding sudah selesai.");

  const parsed = z.enum(CHANNEL_OPTION_IDS).safeParse(optionId);
  if (!parsed.success) return fail("Pilihan channel tidak valid.");
  const option = sampleChannels(user.id, user.name).find((c) => c.optionId === parsed.data);
  if (!option) return fail("Pilihan channel tidak valid.");

  const existing = await getOwnChannel(user.id);
  const data = {
    youtubeChannelId: option.youtubeChannelId,
    title: option.title,
    thumbnail: option.thumbnail,
  };
  if (existing) {
    // Ganti channel: status koneksi diulang dari awal.
    await prisma.channel.update({ where: { id: existing.id }, data: { ...data, connectionStatus: "PENDING_MOD" } });
  } else {
    await prisma.channel.create({ data: { ...data, userId: user.id, connectionStatus: "PENDING_MOD" } });
  }
  await advanceTo(user.id, user.onboardingStep, 1);
  return LANJUT;
}

/**
 * Langkah 1 (akun Google): pilih channel YouTube sungguhan. Daftar diambil ulang dari YouTube di server, jadi hanya
 * channel milik akun yang memberi izin yang bisa dipilih.
 */
export async function selectYoutubeChannel(channelId: string): Promise<ActionResult> {
  const user = await requireCreator();
  if (user.onboardingCompletedAt) return fail("Onboarding sudah selesai.");
  const id = z.string().min(3).max(64).safeParse(channelId);
  if (!id.success) return fail("Pilihan channel tidak valid.");

  let option;
  try {
    option = (await listMyChannels(user.id)).find((c) => c.id === id.data);
  } catch (error) {
    return fail(error instanceof YoutubeConnectionError && error.code === "revoked" ? "Izin YouTube sudah dicabut. Hubungkan ulang YouTube." : "Gagal membaca channel dari YouTube. Coba lagi.");
  }
  if (!option) return fail("Channel ini bukan milik akun Google yang terhubung.");

  const takenBy = await prisma.channel.findUnique({ where: { youtubeChannelId: option.id }, select: { userId: true } });
  if (takenBy && takenBy.userId !== user.id) return fail("Channel ini sudah dihubungkan ke akun JagaLive lain.");

  const existing = await getOwnChannel(user.id);
  const data = { youtubeChannelId: option.id, title: option.title, thumbnail: option.thumbnail };
  if (existing) {
    await prisma.channel.update({ where: { id: existing.id }, data: { ...data, connectionStatus: "PENDING_MOD" } });
  } else {
    await prisma.channel.create({ data: { ...data, userId: user.id, connectionStatus: "PENDING_MOD" } });
  }
  await advanceTo(user.id, user.onboardingStep, 1);
  return LANJUT;
}

/** Langkah 2: pengguna menyatakan sudah menambahkan bot sebagai moderator (demo) atau memahami izin moderasi (YouTube). */
export async function confirmBotAdded(): Promise<ActionResult> {
  const user = await requireCreator();
  if (user.onboardingCompletedAt) return fail("Onboarding sudah selesai.");
  if (!(await getOwnChannel(user.id))) return fail("Pilih channel terlebih dahulu.");
  await advanceTo(user.id, user.onboardingStep, 2);
  return LANJUT;
}

/** Langkah 3: simpan pengaturan filter (sensitivitas, eskalasi, tautan, simulasi, kata). */
export async function saveFilters(input: FilterFormValues): Promise<ActionResult> {
  const user = await requireCreator();
  if (user.onboardingCompletedAt) return fail("Onboarding sudah selesai.");

  const parsed = filterFormSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Pengaturan filter tidak valid.");
  const channel = await getOwnChannel(user.id);
  if (!channel) return fail("Pilih channel terlebih dahulu.");

  const v = parsed.data;
  const settings = {
    sensitivity: v.sensitivity,
    actionPolicy: ACTION_POLICY_PRESETS[v.policyPreset].policy,
    blockAllLinks: v.blockAllLinks,
    blockSuspiciousDomains: v.blockSuspiciousDomains,
    simulationMode: v.simulationMode,
  };
  const blacklist = parseWordList(v.blacklist);
  const whitelist = parseWordList(v.whitelist);

  await prisma.$transaction([
    prisma.moderationSettings.upsert({
      where: { channelId: channel.id },
      create: { channelId: channel.id, ...settings },
      update: settings,
    }),
    prisma.channelWordList.deleteMany({ where: { channelId: channel.id } }),
    prisma.channelWordList.createMany({
      data: [
        ...blacklist.map((word) => ({ channelId: channel.id, word, type: "BLACKLIST" as const })),
        ...whitelist.map((word) => ({ channelId: channel.id, word, type: "WHITELIST" as const })),
      ],
    }),
  ]);
  await advanceTo(user.id, user.onboardingStep, 3);
  return LANJUT;
}

/**
 * Langkah 4: tes koneksi. Akun Google: pemeriksaan sungguhan ke YouTube (izin, akses channel, izin moderasi, fitur
 * live). Akun demo: disimulasikan, hasilnya berhasil setelah jeda singkat.
 */
export async function testConnection(): Promise<ConnectionResult> {
  const user = await requireCreator();
  if (user.onboardingCompletedAt) return { ok: false, error: "Onboarding sudah selesai." };
  const channel = await getOwnChannel(user.id);
  if (!channel) return { ok: false, error: "Pilih channel terlebih dahulu." };
  if (user.onboardingStep < 3) return { ok: false, error: "Selesaikan pengaturan filter terlebih dahulu." };

  if (await hasYoutubeConnection(user.id)) {
    const result = await checkYoutubeAccess(user.id, channel.youtubeChannelId);
    await prisma.channel.update({ where: { id: channel.id }, data: { connectionStatus: result.ok ? "CONNECTED" : "ERROR" } });
    return { ok: true, connected: result.ok, checks: result.checks };
  }

  await new Promise((resolve) => setTimeout(resolve, 1200));
  await prisma.channel.update({ where: { id: channel.id }, data: { connectionStatus: "CONNECTED" } });
  return {
    ok: true,
    connected: true,
    checks: [
      { label: `Terhubung ke channel ${channel.title}`, passed: true },
      { label: "@JagaLiveBot terdeteksi sebagai moderator", passed: true },
      { label: 'Pesan uji "🛡️ JagaLive aktif" terkirim', passed: true },
    ],
  };
}

/** Selesai: tandai onboarding tuntas lalu buka dashboard. Hanya bila channel sudah CONNECTED. */
export async function completeOnboarding(): Promise<ActionResult> {
  const user = await requireCreator();
  if (user.onboardingCompletedAt) redirect("/dashboard");

  const channel = await getOwnChannel(user.id);
  if (!channel || channel.connectionStatus !== "CONNECTED") return fail("Jalankan tes koneksi sampai berhasil.");

  await prisma.user.update({ where: { id: user.id }, data: { onboardingStep: 4, onboardingCompletedAt: new Date() } });
  redirect("/dashboard");
}
