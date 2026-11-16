/**
 * Efek suara saat alert donasi muncul. Bawaan dibuat dengan Web Audio (tanpa berkas audio); "custom" memakai suara
 * unggahan kreator. Dipakai overlay dan pratinjau di dashboard.
 */
export const ALERT_SOUNDS = [
  { id: "none", label: "Tanpa suara" },
  { id: "ting", label: "Ting" },
  { id: "koin", label: "Koin" },
  { id: "lonceng", label: "Lonceng" },
  { id: "fanfare", label: "Fanfare" },
  { id: "custom", label: "Suara sendiri (unggah)" },
] as const;

export type AlertSoundId = (typeof ALERT_SOUNDS)[number]["id"];
export const ALERT_SOUND_IDS = ALERT_SOUNDS.map((s) => s.id) as [AlertSoundId, ...AlertSoundId[]];

type Note = { freq: number; start: number; length: number; type?: OscillatorType };

const PATTERNS: Record<Exclude<AlertSoundId, "none" | "custom">, Note[]> = {
  ting: [{ freq: 880, start: 0, length: 0.5 }],
  koin: [
    { freq: 988, start: 0, length: 0.09, type: "square" },
    { freq: 1319, start: 0.09, length: 0.45, type: "square" },
  ],
  lonceng: [
    { freq: 1047, start: 0, length: 0.9 },
    { freq: 1319, start: 0.15, length: 0.9 },
    { freq: 1568, start: 0.3, length: 1.1 },
  ],
  fanfare: [
    { freq: 523, start: 0, length: 0.14, type: "triangle" },
    { freq: 659, start: 0.14, length: 0.14, type: "triangle" },
    { freq: 784, start: 0.28, length: 0.14, type: "triangle" },
    { freq: 1047, start: 0.42, length: 0.6, type: "triangle" },
  ],
};

/** Putar efek bawaan; selesai saat bunyi habis. volume 0–100. Tidak melempar galat (browser tanpa Web Audio: diam). */
export function playPresetSound(id: AlertSoundId, volume: number): Promise<void> {
  if (id === "none" || id === "custom" || volume <= 0) return Promise.resolve();
  const notes = PATTERNS[id];
  return new Promise((resolve) => {
    try {
      const context = new AudioContext();
      const peak = Math.min(1, Math.max(0, volume / 100)) * 0.3;
      let end = 0;
      for (const note of notes) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const at = context.currentTime + note.start;
        oscillator.type = note.type ?? "sine";
        oscillator.frequency.value = note.freq;
        gain.gain.setValueAtTime(peak, at);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + note.length);
        oscillator.connect(gain).connect(context.destination);
        oscillator.start(at);
        oscillator.stop(at + note.length);
        end = Math.max(end, note.start + note.length);
      }
      setTimeout(() => {
        void context.close();
        resolve();
      }, end * 1000 + 50);
    } catch {
      resolve();
    }
  });
}

/** Putar audio dari URL dengan volume 0–100; selesai saat habis atau gagal. */
export function playUrl(url: string, volume: number): Promise<"ended" | "blocked" | "error"> {
  return new Promise((resolve) => {
    const audio = new Audio(url);
    audio.volume = Math.min(1, Math.max(0, volume / 100));
    let settled = false;
    const done = (result: "ended" | "blocked" | "error") => {
      if (!settled) {
        settled = true;
        resolve(result);
      }
    };
    audio.onended = () => done("ended");
    audio.onerror = () => done("error");
    audio.play().catch((error: unknown) => done(error instanceof DOMException && error.name === "NotAllowedError" ? "blocked" : "error"));
    setTimeout(() => done("ended"), 30_000);
  });
}
