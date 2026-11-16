import { prisma } from "@jagalive/db";

import { HIDDEN_NAME_TEXT } from "@/lib/donations/schemas";
import { donationSpeech } from "@/lib/donations/terbilang";
import { synthesizeSpeech } from "@/lib/donations/tts";

export const dynamic = "force-dynamic";

/**
 * Audio pembacaan satu donasi untuk overlay (WAV, suara Bahasa Indonesia). Teks dibangun di server dari database,
 * bukan dari masukan klien, sehingga endpoint ini tidak bisa dipakai sebagai mesin TTS bebas, dan pesan yang
 * disembunyikan moderasi tidak pernah dibacakan. 404/503 → overlay memakai suara browser.
 */
export async function GET(_request: Request, { params }: RouteContext<"/api/overlay/[token]/tts/[donationId]">) {
  const { token, donationId } = await params;
  const page = await prisma.donationPage.findUnique({ where: { overlayToken: token }, omit: { customSound: true } });
  if (!page) return new Response("Overlay tidak ditemukan.", { status: 404 });

  const donation = await prisma.donation.findFirst({ where: { id: donationId, recipientId: page.userId, status: "PAID" } });
  const message = donation?.message.trim() ?? "";
  if (!donation || donation.messageHidden || !message || !page.ttsEnabled || donation.amount < page.ttsMinAmount) {
    return new Response("Donasi ini tidak dibacakan.", { status: 404 });
  }

  const name = donation.nameHidden ? HIDDEN_NAME_TEXT : donation.donorName;
  const speech = await synthesizeSpeech(donationSpeech(name, donation.amount, message), process.env, fetch, { voice: page.ttsVoice });
  if (!speech) return new Response("Layanan suara tidak tersedia.", { status: 503 });

  return new Response(speech.audio, {
    headers: {
      "Content-Type": speech.contentType,
      "Cache-Control": "private, max-age=3600",
      "Content-Length": String(speech.audio.byteLength),
      "X-JagaLive-Voice": speech.provider,
    },
  });
}
