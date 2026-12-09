/** Agregasi untuk halaman Status Sistem (murni, tanpa database). */

const HOUR_MS = 3_600_000;
const hourFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Jakarta" });

export interface HourPoint {
  /** Jam WIB, mis. "21.00". */
  label: string;
  count: number;
}

/** 24 titik per jam yang berakhir pada jam sekarang. */
export function hourlySeries(times: readonly Date[], now: Date): HourPoint[] {
  const currentHour = Math.floor(now.getTime() / HOUR_MS);
  const points = Array.from({ length: 24 }, (_, i) => ({
    label: `${hourFormat.format(new Date((currentHour - 23 + i) * HOUR_MS))}.00`,
    count: 0,
  }));
  for (const time of times) {
    const index = 23 - (currentHour - Math.floor(time.getTime() / HOUR_MS));
    const point = points[index];
    if (point) point.count++;
  }
  return points;
}
