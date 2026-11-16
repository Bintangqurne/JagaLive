/** Isi event "alert" pada aliran SSE overlay (dibuat di api/overlay/[token]/stream, dipakai komponen overlay). */
export interface OverlayAlert {
  id: string;
  /** Penanda unik tampilan (donasi yang diputar ulang punya `at` baru). */
  key: string;
  name: string;
  amount: number;
  /** null bila pesan kosong atau disembunyikan. */
  message: string | null;
  hidden: boolean;
  hiddenText: string;
  /** Pesan boleh dibacakan (TTS aktif, nominal cukup, dan pesan tidak disembunyikan). */
  speak: boolean;
  durationSec: number;
}
