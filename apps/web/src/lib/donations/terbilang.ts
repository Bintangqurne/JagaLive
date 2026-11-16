/**
 * Angka bulat → kata dalam Bahasa Indonesia, untuk dibacakan text-to-speech.
 *   25000 → "dua puluh lima ribu", 1500000 → "satu juta lima ratus ribu", 1000 → "seribu", 100 → "seratus".
 */
const SATUAN = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];

const join = (head: string, tail: string) => (tail ? `${head} ${tail}` : head);

function words(n: number): string {
  if (n < 12) return SATUAN[n]!;
  if (n < 20) return `${words(n - 10)} belas`;
  if (n < 100) return join(`${words(Math.floor(n / 10))} puluh`, words(n % 10));
  if (n < 200) return join("seratus", words(n - 100));
  if (n < 1_000) return join(`${words(Math.floor(n / 100))} ratus`, words(n % 100));
  if (n < 2_000) return join("seribu", words(n - 1_000));
  if (n < 1_000_000) return join(`${words(Math.floor(n / 1_000))} ribu`, words(n % 1_000));
  if (n < 1_000_000_000) return join(`${words(Math.floor(n / 1_000_000))} juta`, words(n % 1_000_000));
  if (n < 1_000_000_000_000) return join(`${words(Math.floor(n / 1_000_000_000))} miliar`, words(n % 1_000_000_000));
  return join(`${words(Math.floor(n / 1_000_000_000_000))} triliun`, words(n % 1_000_000_000_000));
}

export function terbilang(value: number): string {
  if (!Number.isFinite(value)) return "";
  const n = Math.floor(Math.abs(value));
  const text = n === 0 ? "nol" : words(n);
  return value < 0 ? `minus ${text}` : text;
}

/** Kalimat yang dibacakan untuk sebuah donasi, mis. "Budi memberi dua puluh lima ribu rupiah. Semangat kak!" */
export function donationSpeech(name: string, amount: number, message: string | null): string {
  const intro = `${name} memberi ${terbilang(amount)} rupiah.`;
  return message ? `${intro} ${message}` : intro;
}
