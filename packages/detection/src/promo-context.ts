/**
 * Konteks komentar judol: membedakan promosi dari penonton yang membahas, mengecam, atau curhat soal judi.
 * Dipakai bersama oleh Live Monitor (lewat `analyze`) dan Cek Video.
 */

/**
 * Penanda pembahasan: kecaman, cerita kalah, berita, atau konteks lain (trading). Di video bertema judi, komentar
 * semacam "brantas situs judi online", "percuma, menang pun ga dibayar di situs togel" penuh kata judol tapi
 * bukan promosi. Diuji dari komentar YouTube asli.
 */
export const DISCUSSION =
  /(?<![a-z])(?:blokir|diblokir|dibelokir|blok|berantas|brantas|tangkap|ditangkap|pemerintah|polisi|polri|komdigi|kominfo|menkominfo|hukum|dihukum|hukuman|penjara|karma|azab|haram|dosa|bahaya|korban|rugi|merugikan|bangkrut|h?ancur|ludes|sengsara|tergadai|terjerumus|kecanduan|candu|ngeri|hutang|utang|tutup|ditutup|bodong|penipuan|tipu|ditipu|nipu|bohong|scam|akal|hati|tobat|kapok|stop|iblis|setan|kalah|mustahil|percuma|berhenti|berenti|negara|dpr|aparat|ppatk|satgas|kasus|sidang|terlibat|anji+ng|bangsa+t|presiden|nutup|menutup|nangkap|menangkap|sekongkol|hindari|penipu|rungkad|resah|meresahkan|bandar(?:nya)?|judol|tekor|nama\s*situs|maling|kere|kalian\s*tau|(?:ngk|gak|ga|gk|tidak|tdk)\s*(?:bisa|dibayar|di\s*bayar|di\s*proses|(?:main|maen)\s*la?gi?)|broker|trading|forex|saham|crypto|kripto|bitcoin|dollar|usd|usc|exness|loss|profit)(?![a-z])/;

/** Cerita atau pertanyaan pemain ("aku deposit 200 ribu…", "apa bisa ditarik?"): bukan promosi bila buktinya lemah. */
export const STORY = /(?<![a-z])(?:saya|sya|sy|aku|gw|gua|gue|ane|te?me?n(?:ku)?|apa\s*bisa|gimana|gmn|kenapa|mohon|tolong)(?![a-z])/;

/** Ajakan langsung: tetap promosi walau kalimatnya bernada cerita (testimoni palsu "awalnya kalah, … cek bio"). */
export const CALL_TO_ACTION =
  /cek\s*bio|link\s*(?:alternatif|alt|di\s*bio)|terpercaya|bonus\s*new\s*member|(?<![a-z])(?:daftar|gabung|join)\s*(?:di|sekarang|skrg|disini|yuk)(?![a-z])|(?<![a-z])(?:ayo|yuk|buruan|segera)\s*(?:daftar|gabung|join)(?![a-z])|https?:\/\/|www\./;

/** Bukti promosi kuat: cukup sendiri, kecuali komentarnya bernada pembahasan dan tanpa ajakan langsung. */
export const STRONG_PROMO =
  /ga+c+o+r|modal\s*\d+\w*\s*jadi\s*\d|ma+x+wi+n|sbobet|bandarq|dominoqq|pkv\s*games?|(?:mudah|gampang)\s*(?:menang|jp|maxwin|wd)|lagi\s*rame|rame\s*banget|(?:auto|pasti|langsung)\s*(?:jp|wd|maxwin|cuan|cair)|anti\s*rungkad|bonus\s*(?:new\s*member|deposit|\d)|link\s*(?:alternatif|alt|di\s*bio)|terpercaya|cek\s*bio|(?<![a-z])(?:daftar|gabung|join)\s*(?:di|sekarang|skrg|disini|yuk|bos|kak|gan)(?![a-z])|(?<![a-z])(?:ayo|yuk|buruan|segera)\s*(?:daftar|gabung|join)(?![a-z])|rtp\s*live|bocoran\s*(?:slot|rtp|pola|admin|togel|angka)|pola\s*(?:gacor|jitu|mahjong)|scatter\s*(?:hitam|naga|tumpah)|ngamuk|jp\s*paus|angka\s*jitu|freespin|https?:\/\/|www\./;

/**
 * Bukti promosi lemah: tautan tersamar, ajakan menghubungi, atau nomor kontak. Hanya dihitung bila komentarnya tidak
 * bernada pembahasan, cerita, atau pertanyaan.
 */
export const WEAK_PROMO =
  /(?<![a-z0-9])[a-z0-9-]{2,}\s*(?:\.|\[\.\]|\(\.\)|\[dot\]|dot)\s*(?:com|net|org|xyz|site|online|top|vip|io|me|id|cc|link|club|ly)(?![a-z0-9])|t\.me\/|(?<![a-z])(?:hubungi|japri|klik|wa|whatsapp|tele|telegram)(?![a-z])|(?<!\d)0?8\d[\d\s-]{8,}/;

/** Konteks main/menang yang menyertai nama situs berhuruf biasa ("HOKI777 cuan terus"). */
export const PLAY_CONTEXT =
  /(?<![a-z])(?:main|login|situs|menang\w*|kemenangan\w*|cuan|jp|jackpot|wd|withdraw|depo|deposit|modal|gacor|bonus|member|re[jz]eki\w*|google|bareng|temani|maxwin|scatter)(?![a-z])/;

/** Tautan ke YouTube sendiri (berbagi video lain) bukan promosi situs. */
const YOUTUBE_LINK = /https?:\/\/(?:www\.|m\.)?(?:youtube\.com|youtu\.be)\/\S*/g;

/** Klaim menang yang menyertai nama situs di live chat; lebih sempit dari PLAY_CONTEXT karena "main bareng rizky99" itu wajar. */
export const WIN_CLAIM =
  /(?<![a-z])(?:cuan|jp|jepe+|jackpot|situs|(?:cari|ketik)\s*(?:aja|saja)?\s*di\s*google|wd|withdraw|depo|deposit|gacor|maxwin|scatter|modal\s*receh|menang\s*(?:gede+|besar|mudah|terus)|kemenangan\w*)(?![a-z])/;

/** Janji "tidak bakal rugi" dan sejenisnya memakai kata keluhan, padahal bunyi iklan. */
const PROMISE =
  /(?<![a-z])(?:anti|tanpa|bebas|(?:ga|gak|ngga|nggak|gk|tidak|tdk)\s*(?:akan|bakal|pernah|mungkin|bikin)?)\s*(?:rungkad|rugi|kalah|tipu|bohong)(?![a-z])|(?:ga|gak|ngga|nggak|gk|tidak|tdk|tanpa)\s*(?:bisa\s*)?(?:berhenti|henti)(?![a-z])|bandar\s*(?:judi|togel|slot)?\s*terpercaya/g;

/**
 * Rapikan teks ternormalisasi sebelum dicocokkan: "judi on line" (dieja terpisah) bukan kontak aplikasi LINE, dan
 * tautan YouTube bukan promosi.
 */
export function contextText(normalized: string): string {
  return normalized.replace(YOUTUBE_LINK, " ").replace(/\b(on|off)\s+line\b/g, "$1line").replace(/judi\s*\.\s*online/g, "judi online");
}

export const isDiscussion = (text: string): boolean => DISCUSSION.test(text.replace(PROMISE, " "));

/**
 * Pesan penonton tentang judi, bukan promosi: bernada pembahasan tanpa ajakan langsung, atau berupa cerita/pertanyaan
 * tanpa bukti promosi. Kata "judi" yang ditulis terang-terangan (`plain`) juga tanda pembahasan: promosi menghindari
 * atau menyamarkannya. Pesan tanpa tanda apa pun ("slot pragmatic jp paus") tetap dianggap mencurigakan.
 */
export function isJudolTalk(normalized: string, plain = normalized): boolean {
  const text = contextText(normalized);
  if (CALL_TO_ACTION.test(text)) return false;
  if (isDiscussion(text)) return true;
  return (STORY.test(text) || text.includes("?") || /(?<![a-z])(?:pen|per)?judi/.test(plain)) && !STRONG_PROMO.test(text) && !WEAK_PROMO.test(text);
}
