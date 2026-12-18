import type { Rule } from "./types";

/**
 * Aturan deteksi global bawaan (±100). Menjadi sumber tunggal untuk engine dan seed database.
 * - KEYWORD: bentuk ternormalisasi (huruf kecil, tanpa spasi/simbol, leetspeak sudah dibalik).
 * - REGEX  : dicocokkan pada teks ternormalisasi yang masih mempertahankan spasi antar kata.
 * - DOMAIN : domain tanpa skema/path.
 * - weight : kekuatan sinyal 0–1. Kata ambigu (mis. "slot", "wd") sengaja ringan supaya
 *            konteks wajar seperti "slot inventory" tidak langsung terjaring.
 */
type RuleSeed = Rule;

const kw = (pattern: string, weight: number, note?: string): RuleSeed => ({
  pattern,
  type: "KEYWORD",
  weight,
  note,
});
const re = (pattern: string, weight: number, note?: string): RuleSeed => ({
  pattern,
  type: "REGEX",
  weight,
  note,
});
const dom = (pattern: string, weight: number, note?: string): RuleSeed => ({
  pattern,
  type: "DOMAIN",
  weight,
  note,
});

const KEYWORDS: RuleSeed[] = [
  // Istilah inti judol (kuat)
  kw("gacor", 0.55, "Slang 'gacor' dipakai wajar oleh penonton; baru dianggap spam bila bergabung sinyal lain"),
  kw("maxwin", 0.9),
  kw("togel", 0.9),
  kw("judol", 0.55, "Penonton juga membicarakan judol; hanya spam bila bergabung sinyal lain"),
  kw("judi", 0.6),
  kw("bandar", 0.6),
  kw("bandarq", 0.9),
  kw("dominoqq", 0.9),
  kw("pkv", 0.7),
  kw("sbobet", 0.9),
  kw("casino", 0.6),
  kw("taruhan", 0.6),
  kw("jackpot", 0.6),
  kw("jepe", 0.5),
  kw("rungkad", 0.4),
  kw("cuan", 0.3, "Sangat umum; hanya pelengkap"),
  kw("antirungkad", 0.85),
  kw("slotonline", 0.9),
  kw("situsslot", 0.95),
  kw("situsjudi", 0.95),
  kw("judionline", 0.9),
  kw("casinoonline", 0.85),
  kw("linkalternatif", 0.8),
  kw("newmember", 0.5),
  kw("bonusdeposit", 0.8),
  kw("freespin", 0.8),
  // Nama game / provider (sedang)
  kw("zeus", 0.55, "Juga nama hero/karakter di game"),
  kw("olympus", 0.6),
  kw("pragmatic", 0.6),
  kw("pgsoft", 0.8),
  kw("bonanza", 0.55),
  kw("mahjongways", 0.85),
  kw("sweetbonanza", 0.9),
  kw("starlight", 0.4),
  kw("princess1000", 0.9),
  kw("spaceman", 0.5),
  kw("aviator", 0.5),
  kw("gatesofolympus", 0.95),
  // Istilah ambigu (ringan, butuh sinyal pendamping)
  kw("slot", 0.4, "Ambigu: 'slot inventory', 'save slot'"),
  kw("depo", 0.4),
  kw("deposit", 0.3),
  kw("wd", 0.35, "Ambigu: 'WD-40', 'wd' = withdraw"),
  kw("rtp", 0.5),
  kw("scatter", 0.45),
  kw("jp", 0.25),
  kw("spin", 0.2),
];

const REGEXES: RuleSeed[] = [
  re("s+l+o+t+\\s*(gacor|online|maxwin|hari\\s*ini)", 0.9),
  re("(daftar|join|gabung)\\s+(di\\s+)?(situs|web|website)", 0.8),
  re("situs\\s+\\w+\\s*(gacor|slot|togel|judi)", 0.9),
  re("situs\\s+(terpercaya|resmi|gacor)", 0.55, "Frasa 'situs resmi' juga dipakai komunitas yang wajar"),
  re("wd\\s*(cepat|lancar|langsung)", 0.8),
  re("wd\\s*\\d+\\s*(rb|ribu|k|jt|juta)", 0.85),
  re("(depo|deposit)\\s*\\d+\\s*(rb|ribu|k)", 0.85),
  re("min(imal)?\\s*(depo|deposit)\\s*\\d+", 0.8),
  re("rtp\\s*(live|\\d{2}\\s*%?)", 0.8),
  re("bonus\\s*(new\\s*member|\\d+\\s*%)", 0.85),
  re("bonus\\s*(deposit|harian|mingguan)", 0.6),
  re("link\\s*(alternatif|alt)\\b", 0.8),
  re("(wa|whatsapp|tele(gram)?)\\s*[:\\-]?\\s*\\+?\\d[\\d\\s-]{8,}", 0.8, "Nomor kontak untuk ajakan bermain"),
  re("mahjong\\s*ways?", 0.85),
  re("gates?\\s*of\\s*olympus", 0.9),
  re("sweet\\s*bonanza", 0.9),
  re("starlight\\s*princess", 0.9),
  re("x\\s?\\d{3,}\\s*(maxwin|gacor|jp|jackpot)", 0.85),
  re("scatter\\s*(hitam|emas|merah)", 0.85),
  re("pola\\s*(gacor|pasti\\s*menang|jitu)", 0.9),
  re("bocoran\\s*(slot|rtp|togel|angka|jp)", 0.9),
  re("(pasti|auto|dijamin)\\s*(wd|jp|cuan|maxwin)", 0.85),
  // "pasti menang" wajar di chat esports/politik ("onic pasti menang"): sendirian tidak cukup, perlu sinyal judol lain.
  re("(pasti|auto|dijamin)\\s*menang", 0.45),
  re("anti\\s*rungkad", 0.85),
  re("ba?ndar\\s*(togel|slot|judi|bola|q)", 0.9),
  re("(prediksi|angka)\\s*(jitu|togel|hk|sgp|sdy)", 0.85),
  re("\\b(hk|sgp|sdy)\\s*(pools|malam|hari\\s*ini)", 0.7),
  re("modal\\s*\\d+\\s*(rb|ribu|k)\\s*(?:jadi\\s*\\d+\\s*(?:rb|ribu|k|jt|juta)|(?:jp|wd|cuan|maxwin))", 0.85, "Klaim modal kecil jadi besar"),
  re("cek\\s*(bio|profil|deskripsi)\\s*(aku|saya|gw|gue|ya)?", 0.35, "Ajakan umum; lemah"),
  re("[a-z0-9-]*(slot|toto|gacor|bet)\\d{2,4}\\b", 0.7, "Nama situs bergaya judol"),
  re("@[a-z0-9_]*(jp|slot|toto|gacor|bet|wd)\\d{2,4}\\b", 0.7, "Handle kontak admin situs judol"),
  re("[a-z0-9-]+\\d{2,3}\\s*(\\.|dot)\\s*(com|net|xyz|vip|bio|site|info)", 0.6),
  // Ajakan setor/main di "nama + angka" (ALEXIS777, GACOR52). Kata kerja umum ("pakai rtx4090") sengaja ringan:
  // zona abu-abu, diputuskan model AI.
  re("\\b(dp|depo|deposit)\\s*(di|ke)\\s*[a-z]+\\d{2,4}\\b", 0.9, "Ajakan deposit di situs bernama+angka"),
  re("\\b(main|daftar|gabung|join|pakai|pake|coba)\\s*(di|ke)?\\s*[a-z]{3,}\\d{3,4}\\b", 0.4, "Ajakan ke nama+angka; ambigu (rtx4090)"),
  re("\\b[a-z]{3,}(111|222|333|444|555|666|777|888|999)\\d?\\b", 0.4, "Nama bergaya situs judol dengan angka kembar (alexis777)"),
  // Iming-iming uang. "dp" juga berarti uang muka (dp motor), jadi ringan.
  re("\\b(depo|deposit)\\s*\\d+\\s*(jt|juta)", 0.75),
  re("\\bdp\\s*\\d+\\s*(rb|ribu|k|jt|juta)", 0.4, "Ambigu: DP = uang muka"),
  re("(untung|cuan|profit|wd|cair|menang)\\s*\\d+\\s*(rb|ribu|k|jt|juta)", 0.6, "Klaim hasil uang"),
  re("(dijamin|pasti|auto)\\s*(untung|profit|cair|balik\\s*modal)", 0.8),
  // "pasti kaya" juga ungkapan biasa ("orang bijak sudah pasti kaya"): sendirian tidak cukup.
  re("(dijamin|pasti|auto)\\s*kaya", 0.45),
  // Nama game slot + pujian ("zeuss enak", "olympus lagi pecah"); huruf boleh diulang.
  re("\\b(z+e+u+s+|o+l+y+m+p+u+s+|mahjong|bonanza|starlight|princess|spaceman|aviator)\\s*(lagi\\s*)?(enak|gacor|pecah|maxwin|meledak|x\\s?\\d{2,})", 0.6, "Juga dipakai untuk hero game (zeus dota)"),
];

const DOMAINS: RuleSeed[] = [
  // Pemendek tautan (sering dipakai menyamarkan situs judol)
  dom("bit.ly", 0.5),
  dom("tinyurl.com", 0.5),
  dom("cutt.ly", 0.55),
  dom("s.id", 0.5),
  dom("rebrand.ly", 0.55),
  dom("shorturl.at", 0.55),
  dom("t.ly", 0.55),
  dom("is.gd", 0.55),
  dom("linktr.ee", 0.4),
  dom("lynk.id", 0.35),
  dom("t.me", 0.45, "Tautan Telegram; sering dipakai grup judol"),
  dom("wa.me", 0.45),
  // Contoh situs bergaya judol (fiktif untuk demo)
  dom("dewaslot88.vip", 0.95),
  dom("rajaslot777.com", 0.95),
  dom("gacor4d.net", 0.95),
  dom("naga303.xyz", 0.95),
  dom("zeusmaxwin.site", 0.95),
  dom("olympus1000.bio", 0.95),
  dom("togel4dhk.com", 0.95),
  dom("pgsoftgacor.vip", 0.95),
  dom("mahjong88.info", 0.9),
  dom("sbobet-alt.net", 0.95),
  dom("bandarqq99.com", 0.95),
  dom("sensasi-jackpot.site", 0.9),
  dom("depo10rb.xyz", 0.9),
];

/** Pola yang dikecualikan (efek ALLOW) agar konteks wajar tidak terjaring. */
const ALLOW_RULES: RuleSeed[] = [
  {
    pattern: "slot\\s*(inventory|item|equipment|hotbar|skill)",
    type: "REGEX",
    effect: "ALLOW",
    weight: 1,
    note: "Istilah game: slot inventory",
  },
  {
    pattern: "(save|memory|expansion|pcie|ram|sd\\s*card)\\s*slot",
    type: "REGEX",
    effect: "ALLOW",
    weight: 1,
    note: "Istilah game/hardware",
  },
  {
    pattern: "gacor\\s*(banget|bgt|parah|abis|amat)?\\s*(main(nya)?|gameplay(nya)?|skill(nya)?|aim(nya)?)",
    type: "REGEX",
    effect: "ALLOW",
    weight: 1,
    note: "Pujian ke streamer: gacor banget mainnya",
  },
  {
    pattern: "(main(nya)?|gameplay(nya)?|aim(nya)?)\\s*(lagi\\s*)?gacor",
    type: "REGEX",
    effect: "ALLOW",
    weight: 1,
    note: "Pujian ke streamer: mainnya gacor",
  },
  {
    pattern: "(jangan|stop|hindari|bahaya|haram|say\\s*no\\s*to)\\s*(main\\s*)?(judi|judol|slot)|(judi|judol)\\s*(itu\\s*)?(jangan|haram|bahaya|merusak)",
    type: "REGEX",
    effect: "ALLOW",
    weight: 1,
    note: "Ajakan menjauhi judi",
  },
  {
    pattern: "(maxwin|rtp|scatter|gacor)\\s*(itu\\s*)?apa(an)?|apa(an)?\\s*(itu\\s*)?(maxwin|rtp|scatter)",
    type: "REGEX",
    effect: "ALLOW",
    weight: 1,
    note: "Bertanya arti istilah",
  },
];

export const DEFAULT_GLOBAL_RULES: readonly Rule[] = [
  ...KEYWORDS,
  ...REGEXES,
  ...DOMAINS,
  ...ALLOW_RULES,
];
