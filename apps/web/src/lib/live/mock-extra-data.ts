/**
 * Chat simulasi untuk kemampuan deteksi tambahan: banjir pesan kembar, akun bernama spam, dan pesan
 * "abu-abu" yang hanya tertangkap penilai AI (paket Pro). Tidak memuat kata kunci kuat agar tidak
 * tertangkap oleh aturan biasa.
 */

/** Satu gelombang = satu teks yang sama dikirim banyak akun yang tampak biasa. */
export const FLOOD_TEXTS: readonly string[] = [
  "kak yang mau penghasilan tambahan harian boleh gabung grup aku sekarang",
  "ada kerjaan online gaji harian tanpa modal, minat langsung chat admin kami",
  "halo semua, cek profil aku ada info penting buat kalian yang lagi butuh uang",
  "dapatkan hadiah spesial hari ini khusus pemirsa live, klik tautan di profil kami",
];

/** Akun yang tampak seperti penonton biasa, dipakai bergantian dalam gelombang banjir. */
export const FLOOD_ACCOUNTS: readonly string[] = [
  "Rina Oktaviani", "Agus Setiawan", "Maya Puspita", "Doni Kurniawan", "Lilis Suryani", "Hendra Gunawan", "Tia Amelia", "Rudi Hartono",
  "Wati Susanti", "Bayu Nugraha", "Yuli Astuti", "Fandi Ahmad", "Ayu Lestari", "Joko Santoso", "Mega Pratiwi", "Iwan Setiabudi",
];

/** Nama akun berbukti kuat sebagai promosi judol; isi pesannya sendiri tampak wajar. */
export const NAME_SPAM_ACCOUNTS: readonly string[] = [
  "DEWA MAXWIN",
  "Togel HK Malam",
  "Info WD Cepat",
  "Bocoran RTP Live",
  "Bonus New Member",
  "Bang Depo 10rb",
];

/** Pesan abu-abu: satu kata lemah ("cuan", "deposit") ditambah ajakan, kontak, dan iming-iming uang. */
export const GRAY_MESSAGES: readonly string[] = [
  "hubungi wa aku ya, cuan lumayan hari ini",
  "japri aku via telegram, cuan lancar modal kecil sekarang",
  "chat admin lewat wa buat tahu caranya, cuan harian terbatas",
  "klik link di profil, deposit kecil untung besar hari ini",
];
