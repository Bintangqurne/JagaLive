import { prisma } from "@jagalive/db";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { requireOnboardedCreator } from "@/lib/auth/dal";
import { IMAGE_SLOTS, type ImageSlot } from "@/lib/donations/alert-style";
import { checkImageFile, MAX_IMAGE_BYTES } from "@/lib/donations/image-file";

export const dynamic = "force-dynamic";

/** Unggah gambar/GIF alert (multipart: "file", "slot" = default | special). Jenis dicek dari isi berkas; maks 2 MB. */
export async function POST(request: Request) {
  const user = await requireOnboardedCreator();
  const page = await prisma.donationPage.findUnique({ where: { userId: user.id }, select: { userId: true } });
  if (!page) return NextResponse.json({ error: "Aktifkan halaman donasi terlebih dahulu." }, { status: 400 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const slot = String(form?.get("slot") ?? "");
  if (!(IMAGE_SLOTS as readonly string[]).includes(slot)) return NextResponse.json({ error: "Slot gambar tidak dikenal." }, { status: 400 });
  if (!(file instanceof File)) return NextResponse.json({ error: "Pilih berkas gambar." }, { status: 400 });
  if (file.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: "Ukuran maksimal 2 MB." }, { status: 400 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = checkImageFile(bytes);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });

  const name = file.name.replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0, 80) || "gambar";
  const key = { userId_slot: { userId: user.id, slot: slot as ImageSlot } };
  await prisma.alertMedia.upsert({
    where: key,
    create: { userId: user.id, slot, data: bytes, type: check.type, name },
    update: { data: bytes, type: check.type, name },
  });
  revalidatePath("/dashboard/donations", "layout");
  return NextResponse.json({ ok: true, name, type: check.type });
}
