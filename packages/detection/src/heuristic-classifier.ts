import type { Classifier } from "./types";

/**
 * Penilai "AI" SEMENTARA berbasis fitur, lewat antarmuka `Classifier`. Sampai model hasil training tersedia,
 * ia memeriksa ciri umum pesan ajakan (ajakan bertindak + kontak + iming-iming uang + desakan waktu).
 * Pesan baru dianggap mencurigakan bila memuat sedikitnya tiga kelompok ciri sekaligus, sehingga obrolan
 * wajar yang kebetulan memuat satu atau dua kata tidak ikut terjaring.
 *
 * Untuk menukar dengan model sungguhan, cukup berikan `Classifier` lain ke `analyzeWithClassifier`.
 */

const FEATURES: { name: string; re: RegExp; strength: number }[] = [
  {
    name: "ajakan",
    re: /(?<![a-z0-9])(?:hubungi|japri|chat\s+(?:aku|saya|admin)|dm\s+(?:aku|saya|admin)|klik\s+link|ayo\s+(?:gabung|daftar|join)|cek\s+(?:bio|profil))(?![a-z0-9])/,
    strength: 0.35,
  },
  {
    name: "kontak",
    re: /(?<![a-z0-9])(?:wa|whatsapp|tele|telegram|line)(?![a-z0-9])|@[a-z0-9_]{4,}|(?<!\d)0?8\d[\d\s-]{8,}/,
    strength: 0.35,
  },
  {
    name: "uang",
    re: /(?<![a-z0-9])(?:cuan|untung|penghasilan|uang\s+jajan|saldo|bonus|hadiah|modal|\d+\s*(?:rb|ribu|jt|juta))(?![a-z0-9])/,
    strength: 0.3,
  },
  { name: "desakan", re: /(?<![a-z0-9])(?:hari\s+ini|sekarang|terbatas|buruan|segera|khusus)(?![a-z0-9])/, strength: 0.15 },
];

const PROMO_CUES = new Set(["ajakan", "kontak", "uang"]);
const LINK = /https?:\/\/|www\.|(?<![a-z0-9])[a-z0-9-]{2,}\.(?:com|net|org|xyz|site|online|top|vip|io|me|id|cc|link|club)(?![a-z0-9])/;

/**
 * Apakah teks memuat setidaknya satu ciri promosi (ajakan bertindak, kontak, iming-iming uang, atau tautan).
 * Dipakai sebagai syarat deteksi banjir: penonton asli juga sering kompak mengetik kalimat yang sama
 * ("selamat ulang tahun bang"), dan itu tidak boleh ditindak hanya karena kembar.
 */
export function hasPromoCue(normalized: string): boolean {
  return LINK.test(normalized) || FEATURES.some((feature) => PROMO_CUES.has(feature.name) && feature.re.test(normalized));
}

/** Jumlah kelompok ciri minimum agar penilai memberi peluang > 0. */
export const MIN_FEATURE_GROUPS = 3;

export const heuristicClassifier: Classifier = {
  classify(_message, normalized) {
    const hits = FEATURES.filter((feature) => feature.re.test(normalized));
    if (hits.length < MIN_FEATURE_GROUPS) return 0;
    const none = hits.reduce((acc, feature) => acc * (1 - feature.strength), 1);
    return Math.round((1 - none) * 1000) / 1000;
  },
};
