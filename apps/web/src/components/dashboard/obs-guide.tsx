import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const STEPS: { title: string; body: React.ReactNode }[] = [
  {
    title: "Tambah Browser source",
    body: (
      <>
        Di OBS, kotak <strong>Sources</strong> → <strong>+</strong> → <strong>Browser</strong>, beri nama (mis. &ldquo;Alert Donasi&rdquo;).
      </>
    ),
  },
  {
    title: "Tempel URL & ukuran",
    body: (
      <>
        Salin <strong>URL alert</strong> di atas. Lebar <strong>1920</strong>, tinggi <strong>1080</strong> (seukuran kanvas). Custom CSS biarkan bawaan;
        latar overlay sudah transparan.
      </>
    ),
  },
  {
    title: "Nyalakan audio",
    body: (
      <>
        Centang <strong>Control audio via OBS</strong> supaya efek dan pembaca masuk ke stream. Agar kamu ikut mendengar: Audio Mixer → ⋮ →{" "}
        <strong>Advanced Audio Properties</strong> → <strong>Monitor and Output</strong>.
      </>
    ),
  },
  {
    title: "Atur urutan & tes",
    body: (
      <>
        Taruh source alert paling atas di daftar Sources (di depan game/webcam), lalu tekan <strong>Kirim alert uji</strong>.
      </>
    ),
  },
];

/** Langkah singkat memasang overlay di OBS. */
export function ObsGuide() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Pasang di OBS</CardTitle>
        <CardDescription>Empat langkah, cukup sekali. Target donasi, leaderboard, running text, dan live chat bersih dipasang dengan cara yang sama (ukurannya ada di keterangan tiap URL).</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="grid gap-4 sm:grid-cols-2">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-3 rounded-xl border p-3">
              <span className="bg-primary text-primary-foreground grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold">
                {index + 1}
              </span>
              <div className="flex flex-col gap-1 text-sm">
                <span className="font-medium">{step.title}</span>
                <span className="text-muted-foreground">{step.body}</span>
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
