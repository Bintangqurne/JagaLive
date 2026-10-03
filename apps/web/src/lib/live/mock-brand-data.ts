/**
 * Chat simulasi seputar produk kreator, untuk mendemokan perlindungan merek ("anti black campaign").
 * Tiga jenis: hinaan dan perbandingan (harus dihapus) serta pesan aman (pujian, pertanyaan, negasi
 * seperti "gak jelek kok") yang TIDAK boleh ikut terhapus.
 */

type Template = (brand: string) => string;

export const BRAND_DISPARAGE: readonly Template[] = [
  (b) => `${b} jelek banget, jangan beli!`,
  (b) => `${b} itu produk sampah`,
  (b) => `penipu! ${b} cuma bisa ngibul`,
  (b) => `kapok pake ${b}, rusak dalam seminggu`,
  (b) => `${b} abal-abal gaes`,
  (b) => `hati-hati sama ${b}, scam`,
  (b) => `jangan percaya review ${b}, bohong semua`,
  (b) => `${b} kemahalan buat kualitas segitu`,
  (b) => `gak worth it beli ${b}`,
  (b) => `nyesel beli ${b}, murahan`,
  (b) => `produk ${b} s4mp4h`,
  (b) => `${b} tidak bagus sama sekali`,
];

export const BRAND_COMPARISON: readonly Template[] = [
  (b) => `mending pake merk lain daripada ${b}`,
  (b) => `${b} kalah jauh sama merk sebelah`,
  (b) => `lebih bagus produk sebelah dibanding ${b}`,
  (b) => `${b} vs kompetitor, jelas kompetitor menang`,
  (b) => `bagusan yang lain ketimbang ${b}`,
  (b) => `kenapa gak pake yang lebih murah dari ${b}?`,
  (b) => `${b} lebih mahal dibanding yang lain`,
];

export const BRAND_SAFE: readonly Template[] = [
  (b) => `${b} keren banget kak`,
  (b) => `produknya ${b} awet ya, udah setahun`,
  (b) => `kak ${b} masih ada stok?`,
  (b) => `makasih rekomendasinya, jadi beli ${b}`,
  (b) => `${b} gak jelek kok, malah bagus`,
  (b) => `ada diskon ${b} nggak hari ini?`,
  (b) => `${b} worth it sih`,
  (b) => `${b} bukan penipu, aku udah beli dua kali`,
];

/** Akun yang melancarkan kampanye hitam (nama netral supaya tidak terlalu "ketahuan" di demo). */
export const BRAND_ATTACKER_NAMES: readonly string[] = [
  "Pemerhati Gadget",
  "User_88213",
  "Si Kritikus",
  "Anonim 4412",
  "Reviewer Jujur",
  "Pembeli Kecewa",
  "Netizen Budiman",
  "Bang Komparasi",
];
