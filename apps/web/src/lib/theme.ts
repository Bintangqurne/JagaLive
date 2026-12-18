/**
 * Preset tema (pola sama dengan idd-web / fds-web): warna dan gaya tiap preset ada di styles/themes.css
 * di bawah html[data-preset="..."]. Terang/gelap tetap diatur next-themes lewat kelas .dark di <html>.
 * Preset berlaku di landing page dan dashboard sekaligus, disimpan di localStorage.
 */
export const THEME_PRESETS = [
  {
    id: "cyberpunk",
    label: "Cyberpunk",
    description: "Bawaan: hitam, biru neon, oranye",
    // contoh warna untuk pratinjau di menu: latar, panel, aksen 1, aksen 2
    dark: ["#01030a", "#050505", "#1f6bff", "#ff6a1f"],
    light: ["#cfd5e3", "#eef0f5", "#0567fb", "#fd6118"],
  },
  {
    id: "midnight",
    label: "Midnight",
    description: "Kaca buram nila, dari FDS",
    dark: ["#080a14", "#0e1120", "#a5acdf", "#c4b5fd"],
    light: ["#eef0fa", "#ffffff", "#4a50c8", "#7c83e0"],
  },
  {
    id: "neo",
    label: "Neo Brutalism",
    description: "Garis tebal, bayangan keras, pastel",
    dark: ["#1d2023", "#2a2e33", "#ffd24d", "#ff8f73"],
    light: ["#fbf3e4", "#ffffff", "#f4512c", "#ffb800"],
  },
] as const;

export type ThemePresetId = (typeof THEME_PRESETS)[number]["id"];
export const DEFAULT_THEME_PRESET: ThemePresetId = "cyberpunk";
export const THEME_PRESET_STORAGE_KEY = "theme-preset";
const CHANGE_EVENT = "theme-preset-change";

export const isThemePreset = (id: unknown): id is ThemePresetId =>
  THEME_PRESETS.some((p) => p.id === id);

/**
 * Dijalankan di <head> sebelum halaman tampil supaya preset tersimpan tidak berkedip.
 * Nilai lama dari daftar template sebelumnya ("neo-brutalism", "midnight-bloom", dll.) dipetakan ke preset baru.
 */
export const themePresetBootScript = `try{var p=localStorage.getItem(${JSON.stringify(THEME_PRESET_STORAGE_KEY)});if(p==="neo-brutalism")p="neo";else if(p&&p.indexOf("midnight")===0)p="midnight";document.documentElement.dataset.preset=${JSON.stringify(
  THEME_PRESETS.map((p) => p.id),
)}.indexOf(p)>-1?p:${JSON.stringify(DEFAULT_THEME_PRESET)}}catch(e){}`;

export function getThemePreset(): ThemePresetId {
  if (typeof document === "undefined") return DEFAULT_THEME_PRESET;
  const id = document.documentElement.dataset.preset;
  return isThemePreset(id) ? id : DEFAULT_THEME_PRESET;
}

export function subscribeThemePreset(cb: () => void) {
  window.addEventListener(CHANGE_EVENT, cb);
  return () => window.removeEventListener(CHANGE_EVENT, cb);
}

export function setThemePreset(id: ThemePresetId) {
  document.documentElement.dataset.preset = id;
  try {
    localStorage.setItem(THEME_PRESET_STORAGE_KEY, id);
  } catch {
    /* mode privat: cukup berlaku untuk kunjungan ini */
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/**
 * Ganti tema dengan lingkaran yang membesar dari titik klik (View Transitions API, sama seperti toggle terang/gelap
 * di landing page). Browser tanpa dukungan atau "kurangi gerakan" langsung berganti tanpa animasi.
 */
export function changeThemeWithTransition(apply: () => void, point?: { x: number; y: number }) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || reduce) {
    apply();
    return;
  }
  const root = document.documentElement;
  root.style.setProperty("--x", `${((point?.x ?? window.innerWidth / 2) / window.innerWidth) * 100}%`);
  root.style.setProperty("--y", `${((point?.y ?? 0) / window.innerHeight) * 100}%`);
  root.classList.remove("page-transition");
  root.classList.add("theme-transition");
  const t = document.startViewTransition(apply);
  t.finished.finally(() => root.classList.remove("theme-transition"));
}
