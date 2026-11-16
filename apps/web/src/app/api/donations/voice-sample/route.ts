import { requireOnboardedCreator } from "@/lib/auth/dal";
import { alertSoundSchema } from "@/lib/donations/schemas";
import { synthesizeSpeech } from "@/lib/donations/tts";

export const dynamic = "force-dynamic";

const SAMPLE = "Budi memberi dua puluh lima ribu rupiah. Semangat terus streamingnya, kak!";

/** Contoh suara pembaca untuk dashboard (hanya kreator yang masuk). ?voice= nama suara Google, kosong = otomatis. */
export async function GET(request: Request) {
  await requireOnboardedCreator();
  const raw = new URL(request.url).searchParams.get("voice");
  const voice = alertSoundSchema.shape.ttsVoice.safeParse(raw || null);
  if (!voice.success) return new Response("Nama suara tidak valid.", { status: 400 });
  const speech = await synthesizeSpeech(SAMPLE, process.env, fetch, { voice: voice.data });
  if (!speech) return new Response("Layanan suara tidak tersedia.", { status: 503 });
  return new Response(speech.audio, {
    headers: { "Content-Type": speech.contentType, "Cache-Control": "private, max-age=3600", "X-JagaLive-Voice": speech.provider },
  });
}
