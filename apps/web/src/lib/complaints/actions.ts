"use server";

import { prisma } from "@jagalive/db";
import { revalidatePath } from "next/cache";

import { requireCreator } from "@/lib/auth/dal";

import { DAILY_COMPLAINT_LIMIT, complaintSchema, type ComplaintValues } from "./schemas";

export type ComplaintActionResult = { ok: true } | { ok: false; error: string };

/** Kirim pengaduan baru. Tampil di riwayat kreator dan antrean admin (/admin/complaints). */
export async function submitComplaint(input: ComplaintValues): Promise<ComplaintActionResult> {
  const user = await requireCreator();
  const parsed = complaintSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Data pengaduan tidak valid." };

  const recent = await prisma.complaint.count({ where: { userId: user.id, createdAt: { gte: new Date(Date.now() - 86_400_000) } } });
  if (recent >= DAILY_COMPLAINT_LIMIT) return { ok: false, error: "Batas pengaduan hari ini tercapai. Coba lagi besok." };

  const { category, subject, message, link } = parsed.data;
  await prisma.complaint.create({ data: { userId: user.id, category, subject, message, link: link || null } });
  revalidatePath("/dashboard/complaints");
  revalidatePath("/admin", "layout");
  return { ok: true };
}
