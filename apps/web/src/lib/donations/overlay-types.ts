import type { AlertSoundId } from "./alert-sounds";
import type { AlertStyle } from "./alert-style";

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
  /** Efek suara saat alert muncul dan volumenya (0–100). */
  sound: AlertSoundId;
  soundVolume: number;
  /** Berubah setiap pengaturan disimpan; dipakai agar suara unggahan terbaru tidak tertahan cache browser. */
  soundVersion: number;
  /** Volume pembaca 0–100. */
  ttsVolume: number;
  /** Tampilan kartu (posisi, warna, animasi, ukuran). */
  style: AlertStyle;
  /** URL gambar/GIF yang tampil bersama alert, atau null. */
  imageUrl: string | null;
}
