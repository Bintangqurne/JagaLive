/**
 * Mode Darurat: saat laju deteksi spam melonjak (serangan bot), sensitivitas dinaikkan sementara.
 * Logika murni; waktu selalu berasal dari waktu pesan, bukan jam server, sehingga hasilnya sama bila diputar ulang.
 */

export const EMERGENCY_WINDOW_MS = 60_000;
/** Jumlah deteksi dalam jendela yang memicu mode darurat. */
export const EMERGENCY_TRIGGER = 12;
/** Lama mode darurat bertahan sejak pemicu terakhir. */
export const EMERGENCY_DURATION_MS = 180_000;

export class EmergencyMonitor {
  private until: number | null;
  private recent: number[];

  /**
   * @param until   kapan mode darurat berakhir (ms epoch) bila sedang aktif, atau null
   * @param recent  waktu (ms epoch) deteksi spam yang baru terjadi, untuk melanjutkan hitungan
   */
  constructor(until: number | null = null, recent: readonly number[] = []) {
    this.until = until;
    this.recent = [...recent].sort((a, b) => a - b);
  }

  isActive(at: number): boolean {
    return this.until !== null && at < this.until;
  }

  /** Waktu berakhir mode darurat (ms epoch) atau null. */
  get endsAt(): number | null {
    return this.until;
  }

  /** Catat satu deteksi spam pada waktu `at`; memicu atau memperpanjang mode darurat bila ambang terlampaui. */
  record(at: number): void {
    const cutoff = at - EMERGENCY_WINDOW_MS;
    this.recent = this.recent.filter((t) => t >= cutoff);
    this.recent.push(at);
    if (this.recent.length >= EMERGENCY_TRIGGER) this.until = Math.max(this.until ?? 0, at + EMERGENCY_DURATION_MS);
  }
}
