"use server";

import { prisma } from "@jagalive/db";
import { DEMO_ACCOUNT_KEYS, DEMO_ACCOUNTS } from "@jagalive/shared";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { renewDemoCreatorIfNeeded } from "@/lib/billing/subscription";

import { homePathFor } from "./dal";
import { demoAdminEnabled } from "./demo";
import { encryptSession, SESSION_COOKIE, sessionCookieOptions } from "./session-core";

const loginSchema = z.object({ account: z.enum(DEMO_ACCOUNT_KEYS) });

type LoginResult = { ok: true; destination: string } | { ok: false; error: string };

/** Kreator baru selalu mulai dari awal agar wizard onboarding bisa didemokan berulang kali. */
async function resetDemoNewCreator(userId: string) {
  await prisma.$transaction([
    prisma.channel.deleteMany({ where: { userId } }),
    prisma.user.update({ where: { id: userId }, data: { onboardingStep: 0, onboardingCompletedAt: null } }),
  ]);
}

async function createDemoSession(account: z.infer<typeof loginSchema>["account"]): Promise<LoginResult> {
  let user;
  try {
    const demo = DEMO_ACCOUNTS[account];
    if (account === "newCreator") await resetDemoNewCreator(demo.id);
    // Akun demo Pro tetap Pro walau seed sudah berminggu-minggu (diperpanjang lewat pembayaran simulasi).
    if (account === "creator") await renewDemoCreatorIfNeeded(demo.id);
    user = await prisma.user.findUnique({ where: { email: demo.email } });
  } catch (error) {
    console.error("[auth] database tidak dapat diakses saat login demo:", error);
    return { ok: false, error: "db" };
  }
  if (!user) return { ok: false, error: "not-seeded" };
  if (user.status !== "ACTIVE") return { ok: false, error: "suspended" };

  try {
    const token = await encryptSession({ userId: user.id, role: user.role });
    (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions());
  } catch (error) {
    // Paling umum: SESSION_SECRET kosong/pendek saat berjalan sebagai production.
    console.error("[auth] gagal membuat sesi:", error);
    return { ok: false, error: "secret" };
  }
  return { ok: true, destination: homePathFor(user) };
}

/** Login demo (hanya aktif bila DEMO_MODE=true): memilih salah satu akun hasil seed. */
export async function loginAs(formData: FormData): Promise<void> {
  if (process.env.DEMO_MODE !== "true") redirect("/login?error=demo-off");

  const parsed = loginSchema.safeParse({ account: formData.get("account") });
  if (!parsed.success) redirect("/login?error=invalid");

  if (parsed.data.account === "admin" && !demoAdminEnabled()) redirect("/login?error=demo-admin-off");

  const result = await createDemoSession(parsed.data.account);
  // redirect() melempar kontrol alur, jadi dipanggil di luar try/catch.
  redirect(result.ok ? result.destination : `/login?error=${result.error}`);
}

export async function logout(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
