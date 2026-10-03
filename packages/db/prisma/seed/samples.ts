/**
 * Contoh pesan mentah untuk log moderasi dummy. Skor, layer, aturan, dan teks ternormalisasi
 * TIDAK ditulis tangan: dihitung oleh engine deteksi (lihat build.ts) agar data seed konsisten.
 */

export const SPAM_TEXTS: readonly string[] = [
  "S L O T  G A C O R hari ini wajib coba",
  "m4xw1n t1ap hari di s1tus kami",
  "Z3US ng4muk parah, wd jutaan",
  "t0t0 t0gel 4d hk malam ini",
  "ɢᴀᴄᴏʀ ʙᴀɴɢᴇᴛ ᴏʟʏᴍᴘᴜs",
  "Ｓｃａｔｔｅｒ hitam turun terus",
  "jackp0t sensasional x500 malam ini",
  "bandar jud1 terpercaya 2026",
  "mahjong ways 2 gacoooor bgt",
  "pgsoft hari ini gacor kk",
  "slot pragmatic jp paus malam ini",
  "RTP live hari ini 98% bang",
  "dep0 10rb lgsg dpt bonus",
  "W.D cepat lancar no ribet",
  "wd 50jt langsung cair bro",
  "bocoran sl0t pola pasti menang",
  "Gates 0f Olympus lagi panas bro",
  "sweet b0nanza scatter tumpah",
  "gabung di situs ini bonus new member 100%",
  "Daftar di situs terpercaya anti rungkad",
  "pola gacor malam ini auto cuan",
  "WA 0812 0000 0000 deposit murah",
  "modal 20rb jadi 2jt, ayo coba",
  "klik s1tus [dot] com/gacor88",
  "daftar di bit . ly/rajaslot88 sekarang",
  "https://dewaslot88.vip/daftar bonus 100%",
  "link alternatif: gacor4d(.)net",
  "cek bio → naga303 dot xyz",
  "t.me/rajagacor_official join sekarang",
  "𝐒𝐋𝐎𝐓 𝐆𝐀𝐂𝐎𝐑 𝐌𝐀𝐗𝐖𝐈𝐍",
];

/** Pesan yang tampak biasa, dikirim akun dengan reputasi buruk lintas channel. */
export const REPUTATION_TEXTS: readonly string[] = [
  "yang mau cuan chat aku ya",
  "kak cek bio aku yaa 🔥🔥",
  "ayo cek bio aku, banyak yang sudah cuan",
];

/** Pesan wajar yang terjaring pada sensitivitas ketat (false positive). */
export const FALSE_POSITIVE_TEXTS: readonly string[] = [
  "bang itu gacor banget gamenya, gila",
  "jackpot dapet legendary drop di dungeon!",
  "zeus build di dota ini op banget",
  "scatter shot nya kenceng banget di valorant",
  "join di discord komunitas kita bang, situs resminya ada di deskripsi",
  "cuan banget hari ini dagangan laris, cek bio ya",
];

export const MANUAL_TEXTS: readonly string[] = [
  "kamu jelek banget anjir keluar aja",
  "spoiler endingnya dong pls",
];

/** Nama produk contoh milik kreator seed (Raka), dilindungi lewat perlindungan merek. */
export const SEED_BRAND = "RakaGear";

/** Kampanye hitam terhadap produk Raka: hinaan dan perbandingan. Metadata dihitung engine (lihat build.ts). */
export const BRAND_TEXTS: readonly string[] = [
  "RakaGear jelek banget, jangan beli!",
  "rakagear itu produk sampah",
  "penipu! RakaGear cuma bisa ngibul",
  "kapok pake RakaGear, rusak dalam seminggu",
  "RakaGear abal-abal gaes",
  "hati-hati sama RakaGear, scam",
  "gak worth it beli RakaGear",
  "mending pake merk lain daripada RakaGear",
  "RakaGear kalah jauh sama merk sebelah",
  "lebih bagus produk sebelah dibanding RakaGear",
  "RakaGear vs kompetitor, jelas kompetitor menang",
  "bagusan yang lain ketimbang RakaGear",
];

export const BRAND_HANDLES: readonly string[] = [
  "Pemerhati Gadget",
  "User_88213",
  "Si Kritikus",
  "Anonim 4412",
  "Reviewer Jujur",
  "Pembeli Kecewa",
];

export const SPAM_HANDLES: readonly string[] = [
  "GACOR_88_OFFICIAL",
  "Rajaslot Hoki",
  "DEWA MAXWIN",
  "Admin Jackpot ID",
  "Bonus New Member",
  "ZEUS GACOR",
  "Info WD Cepat",
  "Sensasi Olympus",
  "Togel HK Malam",
  "PolaGacor Harian",
  "Mbak Cuan Online",
  "Bang Depo 10rb",
  "SlotHoki_777",
  "Pak Jepe",
  "Cuan Tiap Hari",
  "Naga Emas 303",
  "Bocoran RTP Live",
  "Princess Gacor",
  "Mahjong Master",
  "Agen Terpercaya",
];

export const NORMAL_HANDLES: readonly string[] = [
  "Budi Gamer",
  "Putri Anindya",
  "Dimas Pratama",
  "Nadia Kusuma",
  "Rizky Ramadhan",
  "Salsa Bella",
  "Fajar Nugroho",
  "Aulia Rahma",
];
