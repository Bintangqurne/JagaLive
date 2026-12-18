import { int, pick, type Rng } from "./rng";

/** Data untuk MockProvider: chat wajar, templat spam judol, penyamaran, dan persona penulis. */

export const NORMAL_MESSAGES: readonly string[] = [
  "halo bang, gas mabar malam ini!",
  "audionya jelas banget kak 👍",
  "request lagu dong kak",
  "ending game ini sedih banget sih",
  "makasih udah live malam ini, seru banget",
  "kapan upload video baru bang?",
  "gua dari Bandung nih, salam!",
  "join member channel dong biar dapet badge",
  "mantap live nya, lanjut terus!",
  "🔥🔥🔥 gaskeun bang",
  "slot inventory aku penuh terus wkwk",
  "save slot nya dimana bang?",
  "zeus build di dota ini op banget",
  "scatter shot nya kenceng di valorant",
  "jackpot dapet legendary drop di dungeon!",
  "gacor banget mainnya bang, mantap!",
  "wd-40 buat rantai motor bagus gak ya",
  "rtp itu apa sih bang?",
  "aku mau depo ke bank dulu ya",
  "cuan banget hari ini dagangan laris",
  "link discord ada di deskripsi ya: discord.gg/abcde",
  "bandara Soekarno-Hatta ramai banget tadi",
  "situs resmi komunitas ada di deskripsi",
  "pragmatic banget sih cara mainnya",
  "harga headset 50rb doang di toko sebelah",
  "bang tolong zoom dikit minimap nya",
  "lagi dengerin sambil ngerjain tugas nih",
  "wkwkwk kocak banget barusan",
  "nonton dari HP, lancar nih",
  "boleh minta tips sensitivitas mouse?",
  "salam dari Surabaya kak!",
  "tadi ada yang nanya build item ya bang?",
  "chat nya rame banget malam ini",
  "bang rank berapa sekarang?",
  "gokil clutch nya barusan 🔥",
  "ga sabar nunggu update patch baru",
  "lagu pembukanya apa judulnya bang?",
  "aku baru subscribe, semangat terus ya",
  "sound effect nya lucu banget wkwk",
  "tolong dong kecilin volume musik nya dikit",
  "ada yang tau settingan grafik terbaik buat laptop kentang?",
  "keren bang, edit videonya juga rapi",
  "besok live jam berapa bang?",
  "ngakak liat ekspresi barusan 😂",
  "semangat bang, jangan nyerah!",
  "streamer favorit gue emang beda 🙌",
  "baru pulang kerja, langsung nonton",
  "hadiah giveaway nya apa bang?",
  "bang itu build nya pakai hero apa?",
  "chat pertama!",
  "gas terus bang jangan kasih kendor",
];

/** Penonton yang curhat, bertanya, atau mengecam judol: kata-katanya mirip promosi, tetapi tidak boleh dihapus. */
export const TALK_MESSAGES: readonly string[] = [
  "judi online itu penipuan, jangan pernah coba-coba",
  "tetangga aku bangkrut gara-gara slot bang",
  "dulu aku kecanduan slot, alhamdulillah sekarang udah berhenti",
  "kenapa ya situs judi online susah banget diblokir?",
  "bang bahas bahaya judol dong, adikku kena",
  "tiap main slot kalah terus, nyesel banget",
  "stop judi online, kasihan keluarga di rumah",
  "bot judol mulai rame lagi nih di chat",
  "temenku jual motor buat depo, ujungnya rungkad juga",
  "togel sama slot sama aja, yang kaya cuma bandarnya",
  "semoga yang masih main judi cepet sadar",
  "admin slot mulai nyepam lagi tuh, laporin aja",
];

export const NORMAL_NAMES: readonly string[] = [
  "Dimas Pratama", "Nadia Kusuma", "Budi Gamer", "Putri Anindya", "Rizky Ramadhan", "Salsa Bella", "Fajar Nugroho",
  "Aulia Rahma", "Bagas Saputra", "Citra Lestari", "Dewi Safitri", "Eko Prasetyo", "Fitri Handayani", "Galih Permana",
  "Hana Maharani", "Indra Wijaya", "Jihan Aulia", "Kevin Pratama", "Laras Ayu", "Mario Santoso", "Nanda Putra",
  "Okta Viani", "Pandu Wicaksono", "Qori Amelia", "Reza Mahendra", "Sinta Dewi", "Tegar Firmansyah", "Umi Kalsum",
  "Vino Aditya", "Wulan Sari", "Yoga Pratama", "Zahra Nabila", "Andika Putra", "Bella Safira", "Chandra Gunawan",
  "Dinda Permata", "Erik Susanto", "Farah Diba", "Gilang Ramadhan", "Hesti Rahayu",
];

export const SPAMMER_NAMES: readonly string[] = [
  "GACOR_88_OFFICIAL", "Rajaslot Hoki", "DEWA MAXWIN", "Admin Jackpot ID", "Bonus New Member", "ZEUS GACOR", "Info WD Cepat",
  "Sensasi Olympus", "Togel HK Malam", "PolaGacor Harian", "Mbak Cuan Online", "Bang Depo 10rb", "SlotHoki_777", "Naga Emas 303",
];

/** Nama situs FIKTIF untuk pola bot terbaru: kalimat wajar yang diselipi nama situs berhuruf bergaya. */
const STYLED_SITES = ["𝗡𝗔𝗚𝗔𝗙𝗜𝗞𝗦𝗜𝟴𝟴", "𝐇𝐎𝐊𝐈𝐅𝐈𝐊𝐒𝐈𝟕𝟕𝟕", "ＦＩ ＫＳ Ｉ ＨＯ ＫＩ", "𝙁𝙄𝙆𝙎𝙄𝟰𝘿"];

const DOMAIN_WORDS = ["dewaslot", "rajaslot", "gacor4d", "naga", "zeusmaxwin", "olympus", "togelhk", "pgsoft", "mahjong", "bandarqq"];
const TLDS = ["vip", "xyz", "com", "net", "bio"];

const n = (rng: Rng, min: number, max: number) => String(int(rng, min, max));

/** Templat spam. Tiap templat menghasilkan teks segar dengan angka/domain yang bervariasi. */
export const SPAM_TEMPLATES: readonly ((rng: Rng) => string)[] = [
  (r) => `slot gacor hari ini wajib coba, ${pick(r, ["maxwin", "jp paus", "wd cepat"])}`,
  () => "maxwin tiap hari di situs kami",
  (r) => `wd ${n(r, 5, 90)}jt langsung cair bro`,
  (r) => `RTP live hari ini ${n(r, 90, 99)}% bang`,
  () => "daftar di situs terpercaya anti rungkad",
  (r) => `bonus new member ${pick(r, [50, 100, 200])}% khusus hari ini`,
  () => "bocoran slot pola pasti menang",
  (r) => `togel ${pick(r, ["hk", "sgp", "sdy"])} malam ini angka jitu`,
  (r) => `gabung di ${pick(r, DOMAIN_WORDS)}${n(r, 11, 99)}.${pick(r, TLDS)} bonus 100%`,
  (r) => `link alternatif: ${pick(r, DOMAIN_WORDS)}${n(r, 11, 999)} dot ${pick(r, TLDS)}`,
  (r) => `daftar di bit . ly/${pick(r, DOMAIN_WORDS)}${n(r, 11, 99)} sekarang`,
  (r) => `modal ${n(r, 10, 50)}rb jadi ${n(r, 1, 9)}jt, ayo coba`,
  (r) => `depo ${n(r, 5, 25)}rb langsung dapat bonus`,
  () => "pgsoft hari ini gacor kk",
  () => "scatter hitam turun terus, wd jutaan",
  (r) => `Gates of Olympus lagi panas bro x${n(r, 100, 500)}`,
  () => "sweet bonanza scatter tumpah",
  () => "bandar judi online terpercaya 2026",
  (r) => `jackpot x${n(r, 100, 900)} malam ini, slot pragmatic jp paus`,
  () => "situs slot gacor resmi bonus deposit",
  () => "mahjong ways 2 gacor banget",
  () => "zeus ngamuk wd jutaan, slot gacor",
  (r) => `klik link di bio, ${pick(r, DOMAIN_WORDS)} ${n(r, 11, 99)} maxwin`,
  (r) => `yang mau cuan hubungi tele: @admin${pick(r, ["jp", "slot", "gacor"])}${n(r, 11, 99)} ya`,
  () => "pola gacor malam ini auto cuan",
  (r) => `info maxwin hari ini, cek bio ya kak, wd ${n(r, 5, 50)}jt`,
  (r) => `kontennya bikin betah, ${pick(r, STYLED_SITES)} juga`,
  (r) => `nonton sambil ditemani ${pick(r, STYLED_SITES)} makin seru`,
  (r) => `temen aku baru nyobain ${pick(r, STYLED_SITES)}, katanya enak`,
];

const SMALL_CAPS: Record<string, string> = {
  a: "ᴀ", b: "ʙ", c: "ᴄ", d: "ᴅ", e: "ᴇ", f: "ꜰ", g: "ɢ", h: "ʜ", i: "ɪ", j: "ᴊ", k: "ᴋ", l: "ʟ", m: "ᴍ", n: "ɴ", o: "ᴏ",
  p: "ᴘ", q: "ǫ", r: "ʀ", s: "ꜱ", t: "ᴛ", u: "ᴜ", v: "ᴠ", w: "ᴡ", y: "ʏ", z: "ᴢ",
};
const LEET: Record<string, string> = { a: "4", e: "3", i: "1", o: "0", s: "5" };
const KEY_WORDS = ["gacor", "maxwin", "slot", "togel", "situs", "judi", "scatter", "bonus", "daftar", "bandar"];

const leet = (text: string, rng: Rng) =>
  text.replace(/[aeios]/gi, (c) => (rng() < 0.6 ? (LEET[c.toLowerCase()] ?? c) : c));
const fancy = (text: string) => text.replace(/[a-z]/g, (c) => SMALL_CAPS[c] ?? c);
const upper = (text: string) => text.toUpperCase();
function spaced(text: string, rng: Rng): string {
  const word = KEY_WORDS.find((w) => text.toLowerCase().includes(w));
  if (!word) return text;
  const separator = pick(rng, [".", " ", "-"]);
  return text.replace(new RegExp(word, "i"), (match) => [...match].join(separator));
}

/** Samarkan spam seperti yang dilakukan bot sungguhan agar bukan sekadar pencocokan kata mentah. */
export function disguise(text: string, rng: Rng): string {
  const roll = rng();
  if (roll < 0.25) return text;
  if (roll < 0.5) return leet(text, rng);
  if (roll < 0.65) return spaced(text, rng);
  if (roll < 0.8) return fancy(text.toLowerCase());
  if (roll < 0.9) return upper(text);
  return upper(leet(text, rng));
}
