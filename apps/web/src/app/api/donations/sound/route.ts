import { prisma } from "@jagalive/db";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { requireOnboardedCreator } from "@/lib/auth/dal";
import { checkSoundFile } from "@/lib/donations/sound-file";

export const dynamic = "force-dynamic";

/** Unggah suara alert sendiri (multipart, kolom "file"). Jenis dicek dari isi berkas; maks 1 MB. */
export async function POST(request: Request) {
  const user = await requireOnboardedCreator();
  const page = await prisma.donationPage.findUnique({ where: { userId: user.id }, select: { userId: true } });
  if (!page) return NextResponse.json({ error: "Aktifkan halaman donasi terlebih dahulu." }, { status: 400 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Pilih berkas suara." }, { status: 400 });
  if (file.size > 1024 * 1024) return NextResponse.json({ error: "Ukuran maksimal 1 MB." }, { status: 400 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = checkSoundFile(bytes);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });

  const name = file.name.replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0, 80) || "suara";
  await prisma.donationPage.update({
    where: { userId: user.id },
    data: { customSound: bytes, customSoundType: check.type, customSoundName: name, alertSound: "custom" },
  });
  revalidatePath("/dashboard/donations", "layout");
  return NextResponse.json({ ok: true, name, type: check.type });
}
