import "server-only";

import { prisma } from "@jagalive/db";
import { addMonths } from "@jagalive/shared";

import { GoogleAuthError, type GoogleProfile } from "./google";

/** Email yang otomatis menjadi admin saat masuk dengan Google (ADMIN_EMAILS, dipisah koma). */
export function adminEmails(raw = process.env.ADMIN_EMAILS): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

/**
 * Cari atau buat akun untuk profil Google. Akun dicocokkan lewat ID Google lalu lewat email (yang sudah
 * diverifikasi Google). Akun kreator baru langsung mendapat paket Free satu periode dan masuk wizard onboarding.
 */
export async function upsertGoogleUser(profile: GoogleProfile) {
  if (!profile.emailVerified) throw new GoogleAuthError("Email akun Google ini belum diverifikasi.", "google-unverified");
  const isAdmin = adminEmails().has(profile.email);

  const existing = await prisma.user.findFirst({ where: { OR: [{ googleId: profile.sub }, { email: profile.email }] } });
  if (existing) {
    if (existing.googleId && existing.googleId !== profile.sub) {
      throw new GoogleAuthError("Email ini sudah terhubung ke akun Google lain.", "google-linked");
    }
    return prisma.user.update({
      where: { id: existing.id },
      data: {
        googleId: profile.sub,
        image: existing.image ?? profile.picture,
        // Email di ADMIN_EMAILS dinaikkan menjadi admin; peran tidak pernah diturunkan otomatis.
        ...(isAdmin && existing.role !== "ADMIN" ? { role: "ADMIN" as const } : {}),
      },
    });
  }

  const free = isAdmin ? null : await prisma.plan.findFirst({ where: { priceMonthly: 0, isActive: true }, orderBy: { sortOrder: "asc" } });
  const now = new Date();
  return prisma.user.create({
    data: {
      name: profile.name,
      email: profile.email,
      googleId: profile.sub,
      image: profile.picture,
      role: isAdmin ? "ADMIN" : "CREATOR",
      ...(free
        ? {
            subscription: {
              create: { planId: free.id, status: "ACTIVE", billingCycle: "MONTHLY", currentPeriodStart: now, currentPeriodEnd: addMonths(now, 1) },
            },
          }
        : {}),
    },
  });
}
