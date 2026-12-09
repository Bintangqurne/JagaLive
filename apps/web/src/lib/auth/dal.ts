import "server-only";

import { prisma } from "@jagalive/db";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { demoAdminEnabled, isDemoAdmin } from "./demo";
import { decryptSession, SESSION_COOKIE, type SessionRole } from "./session-core";

/**
 * Data Access Layer: satu-satunya jalan resmi untuk mengetahui siapa penggunanya.
 * Cookie hanya membuktikan identitas; peran dan status akun SELALU dibaca ulang dari database,
 * sehingga akun yang disuspend atau diubah perannya langsung berlaku.
 */

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: SessionRole;
  onboardingStep: number;
  onboardingCompletedAt: Date | null;
}

export type AuthFailure = "suspended" | null;

export const getSession = cache(async () => decryptSession((await cookies()).get(SESSION_COOKIE)?.value));

export const getAuthState = cache(
  async (): Promise<{ user: CurrentUser | null; failure: AuthFailure }> => {
    const session = await getSession();
    if (!session) return { user: null, failure: null };

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        role: true,
        status: true,
        onboardingStep: true,
        onboardingCompletedAt: true,
      },
    });
    if (!user) return { user: null, failure: null };
    // Login admin demo ditutup (DEMO_MODE/DEMO_ADMIN): sesi lamanya ikut tidak berlaku.
    if (isDemoAdmin(user.id) && !demoAdminEnabled()) return { user: null, failure: null };
    if (user.status !== "ACTIVE") return { user: null, failure: "suspended" };

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
        role: user.role,
        onboardingStep: user.onboardingStep,
        onboardingCompletedAt: user.onboardingCompletedAt,
      },
      failure: null,
    };
  },
);

export function homePathFor(user: Pick<CurrentUser, "role" | "onboardingCompletedAt">): string {
  if (user.role === "ADMIN") return "/admin";
  return user.onboardingCompletedAt ? "/dashboard" : "/onboarding";
}

/** Pengguna yang sedang login, atau redirect ke /login. */
export async function requireUser(): Promise<CurrentUser> {
  const { user, failure } = await getAuthState();
  if (!user) redirect(failure ? `/login?error=${failure}` : "/login");
  return user;
}

/** Kreator (admin diarahkan ke panel admin). */
export async function requireCreator(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role === "ADMIN") redirect("/admin");
  return user;
}

/** Kreator yang sudah menyelesaikan onboarding (selain itu diarahkan ke wizard). */
export async function requireOnboardedCreator(): Promise<CurrentUser> {
  const user = await requireCreator();
  if (!user.onboardingCompletedAt) redirect("/onboarding");
  return user;
}

/** Hanya ADMIN (kreator diarahkan ke dashboard). Dipakai juga di server action dan route handler. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "ADMIN") redirect("/dashboard");
  return user;
}
