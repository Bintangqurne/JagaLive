import type { ScanAuthor, ScanComment } from "./analyze-comments";

/**
 * Contoh tiruan untuk tombol "Coba contoh" di /cek (bukan data akun sungguhan): komentar wajar, spam judol yang
 * disamarkan, dan satu kelompok komentar seragam dari akun-akun baru yang muncul berdekatan.
 */
export const SAMPLE_VIDEO = {
  id: "contoh",
  title: "Contoh: Debat Kebijakan Subsidi BBM (data tiruan)",
  channelTitle: "Kanal Contoh",
  channelId: "UC_contoh",
  publishedAt: "2026-12-01T10:00:00Z",
  thumbnail: null,
  commentCount: null,
  viewCount: null,
  live: false,
};

export function sampleComments(now = Date.now()): { comments: ScanComment[]; authors: ScanAuthor[] } {
  const at = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString();
  const comments: ScanComment[] = [];
  const authors: ScanAuthor[] = [];
  let n = 0;
  const add = (authorName: string, text: string, minutesAgo: number, channelId = `UC_normal_${n}`) =>
    comments.push({ id: `c${n++}`, authorName, authorChannelId: channelId, text, publishedAt: at(minutesAgo) });

  const normal = [
    ["@rina.saputri", "Penjelasan narasumber kedua paling masuk akal menurutku, datanya jelas."],
    ["@budi_hartono", "Semoga subsidinya tepat sasaran, di kampung saya banyak yang belum dapat."],
    ["@ahmadfauzi", "Moderatornya kurang tegas, banyak yang dipotong pas lagi jelasin."],
    ["@dewi.lestari", "Kenapa gak dibahas soal transportasi umum ya? padahal itu kuncinya"],
    ["@kangdadan", "Setuju sama poin menit 12:40, harga di daerah memang beda jauh."],
    ["@sinta", "Mantap bang"],
    ["@yogaprat", "Ada link sumber data yang tadi disebut di menit 20? pengen baca"],
    ["@nurhayati", "Saya pedagang kecil, semoga kebijakannya nggak bikin harga bahan pokok naik lagi."],
    ["@farhan.id", "Diskusinya sehat, beda pendapat tapi tetap sopan. Jarang nemu kayak gini."],
    ["@lia_amalia", "Pertama!"],
  ] as const;
  normal.forEach(([name, text], i) => add(name, text, 300 - i * 17));

  const judol = [
    ["@D3WA_G4COR", "sl0t g4c0r hari ini maxw1n terus, depo 10rb langsung wd 2jt cek bio"],
    ["@Pusat-Cuan99", "𝐙𝐄𝐔𝐒 lagi ngamuk bos, daftar di s1tus terpercaya link di bio"],
    ["@Rezeki_Kilat", "bocoran rtp live hari ini 98%, pola pasti menang, buruan join"],
  ] as const;
  judol.forEach(([name, text], i) => add(name, text, 120 - i * 30, `UC_judol_${i}`));

  // Kelompok seragam: 6 akun baru, isi hampir sama, muncul dalam 9 menit.
  const variants = [
    "Kebijakan ini paling tepat untuk rakyat kecil, yang menolak pasti tidak paham kondisi negara",
    "Kebijakan ini paling tepat untuk rakyat kecil, yang menolak pasti tidak paham kondisi negara!!",
    "kebijakan ini paling tepat utk rakyat kecil, yang menolak pasti tidak paham kondisi negara",
    "Kebijakan ini paling tepat untuk rakyat kecil yang menolak pasti tidak paham kondisi negara 👍",
    "Kebijakan ini paling tepat untuk rakyat kecil, yang menolak berarti tidak paham kondisi negara",
    "KEBIJAKAN INI PALING TEPAT UNTUK RAKYAT KECIL, YANG MENOLAK PASTI TIDAK PAHAM KONDISI NEGARA",
  ];
  const names = ["@suara.rakyat2281", "@wargabiasa48812", "@indonesia_maju77031", "@rakyatcerdas5520", "@pendukungsetia90413", "@ani_w"];
  variants.forEach((text, i) => {
    const channelId = `UC_seragam_${i}`;
    add(names[i]!, text, 60 - i * 1.8, channelId);
    authors.push({ channelId, createdAt: new Date(now - (12 + i * 5) * 86_400_000).toISOString(), videoCount: 0 });
  });

  // Satu akun mengulang komentar yang sama.
  for (let i = 0; i < 3; i++) add("@mamat_kopi", "Tolong share video ini sebanyak-banyaknya biar semua orang tahu kebenarannya", 200 - i * 40, "UC_ulang");

  return { comments, authors };
}
