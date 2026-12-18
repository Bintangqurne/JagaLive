import { foldUnicode } from "./normalize";

/**
 * Nama situs judol di dalam komentar, pola bot judol paling umum di YouTube: kalimatnya terdengar wajar
 * ("Kontennya bikin betah, 𝗕𝗘𝗥𝗞𝗔𝗛𝟵𝟵 juga"), sehingga hanya nama situsnya yang bisa dikenali.
 */
export interface SiteBrand {
  /** Nama dalam huruf biasa, mis. "berkah99". */
  name: string;
  /** Ditulis dengan huruf Unicode bergaya/bergaris bawah, atau dieja terpisah ("L N P L A Y 8 8"). */
  styled: boolean;
  /** Bentuk khas nama situs judol: huruf+angka (99, 88, 4d) atau akhiran win/bet/toto/… */
  gambling: boolean;
}

/** Huruf/angka bergaya: matematis, kotak/lingkaran, superskrip, fullwidth, angka berlingkaran, dan aksara suku kata Kanada (ᗪ, ᗩ). */
const STYLED = String.raw`[\u{1D400}-\u{1D7FF}\u{1F130}-\u{1F149}\u{1F150}-\u{1F169}\u{1F170}-\u{1F189}\u{24B6}-\u{24E9}\u{2460}-\u{2468}\u{2776}-\u{2793}\u{1400}-\u{167F}\u{FF10}-\u{FF19}\u{FF21}-\u{FF3A}\u{FF41}-\u{FF5A}\u{210A}-\u{2134}\u{1D2C}-\u{1D6A}\u{1D9B}-\u{1DBF}\u{2B0}-\u{2B8}\u{2071}\u{207F}]`;
/** Huruf Yunani/Kiril sering diselipkan di antara huruf bergaya ("𝓇σϻά"), begitu juga satu angka biasa ("𝐌0𝐍𝐀𝟒𝐃"). */
const STYLED_RUN = new RegExp(String.raw`(?:${STYLED}\p{M}*)(?:(?:${STYLED}|[\u0370-\u04FF]|\d(?=${STYLED}))\p{M}*)*|(?:[A-Za-z][\u0305\u0330-\u035F]){3,}(?:[A-Za-z](?![A-Za-z]))?|[ᴀ-ᴢʙɢʜɪʟɴʀʏꜰꜱǫ]{5,}`, "gu");
const SPACED = /(?<![\p{L}\p{N}])(?:[A-Z] ){3,}(?:\d ?){2,3}(?![\p{L}\p{N}])/gu;
const PLAIN = /(?<![\p{L}\p{N}@._/-])([A-Za-z]{3,20})(4[dD]|\d{2,3})(?!\d|[A-Z]?[a-z]{1,2}\b)/gu;

/** Huruf besar disambung akhiran kecil, gaya khas bot: "GARUDAhoki". */
const MIXED_CASE = /(?<![\p{L}\p{N}@._/-])[A-Z]{4,}(?:hoki|toto|slot|jitu|togel)(?![\p{L}\p{N}])/gu;

/** Sama, tetapi disisipi satu spasi di tengah: "GARU DAhoki". */
const MIXED_SPLIT = /(?<![\p{L}\p{N}@._/-])([A-Z]{1,8}) ([A-Z]{1,3}(?:hoki|toto|slot|jitu|togel))(?![\p{L}\p{N}])/gu;
/** Nama ditempel ke kata sebelumnya: "salah alamatDiPULAU777", "rezeki samaPULAU777". */
const GLUED = /(?<=\p{Ll}{3}|\p{Ll}[Dd]i)([A-Z]{4,20}(?:4D|\d{2,3}))(?![\p{L}\p{N}])/gu;
/** Huruf besar biasa yang dipecah, sering menempel ke kata sebelumnya: "PU L AU 7 7 7", "samaP UL AU7 77", "PU LA U777kasih". */
const FRAGMENTED = /(?<![A-Z0-9])(?:[A-Z]{1,3} ){1,7}(?:[A-Z]{1,3} ?)?(?:7 ?7 ?7|8 ?8 ?8|9 ?9 ?9|1 ?3 ?8|1 ?6 ?8|3 ?0 ?3)(?!\d)|(?<![A-Z0-9])[A-Z]{4,12} (?:7 7 7|8 8 8|9 9 9)(?!\d)/g;
/** "Ga r uda hoki": kata dipecah dengan minimal satu huruf sendirian, diakhiri kata khas situs judol. */
const BROKEN_WORD = /(?<![\p{L}\p{N}])([A-Za-z]{1,3}(?: [a-z]{1,3}){0,3} [b-z](?: [a-z]{1,3}){1,3}) (hoki|toto|slot|togel)(?![\p{L}\p{N}])/gu;
/** "samaGaruda H o k i", "tetapGarudaHoki": nama menempel ke kata sebelumnya. */
const GLUED_WORD = /(?<=\p{Ll}{3})([A-Z][a-z]{3,}) ?(H ?o ?k ?i|T ?o ?t ?o|S ?l ?o ?t|T ?o ?g ?e ?l)(?![\p{L}\p{N}])/gu;
/** Huruf bergaya yang rusak menjadi tanda tanya saat bot mengirimnya: "berkat????????????????????777". */
const CORRUPTED = /(?:\?{8,}|[\uFF21-\uFF3A]{2,}\?{4,})(777|888|999|138|168|188|303|77|88|99)(?!\d)/g;
/** Kata yang huruf biasa dan bergayanya berselang-seling: "g𝐞l𝐨r𝐚4𝐝". */
const INTERLEAVED = new RegExp(String.raw`(?:[A-Za-z0-9]{1,3}${STYLED}{1,3}){2,}[A-Za-z0-9]{0,3}`, "gu");
/** Angka biasa terpisah spasi di belakang nama bergaya ("𝘽𝙀𝙍𝙆𝘼𝙃 99"), bukan jumlah ("99 ribu"). */
const LUCKY_TAIL = /^\s(77|777|88|888|99|999|138|168|188|303|338|388)(?![\p{L}\p{N}.,:%]|\s*(?:rb|ribu|k|jt|juta|persen|orang|tahun|thn|bulan|hari|jam|menit|detik|x|kali|km|hp|subs?)\b)/iu;

const WITH_DIGITS = /^(?=(?:.*[a-z]){3})[a-z][a-z0-9]*(?:\d{2,}|\d[a-z]\d|4d)$/;
const GAMBLING_SUFFIX = /^(?:[a-z0-9]{3,}(?:win|bet|hoki|poker|casino|jp|jitu|bola|sgp|gacor)|[a-z0-9]{2,}(?:toto|slot|togel))$/;
/** Angka "hoki" yang lazim di nama situs judol; angka lain (Season16, jkt48) terlalu umum bila ditulis biasa. */
const LUCKY = /(?:4d|69|77|777|88|888|99|999|138|168|188|303|333|338|388)$/;
/** Nama orang/istilah biasa yang kebetulan berbentuk sama. */
const ORDINARY = /^(?:jkt48|akb48|covid19|darwin|baldwin|marwin|(?:sepak|nonton|pemain|piala|main|pecinta)bola|[a-z]+(?:19|20)\d{2})$/;

/** Pemisah di dalam nama yang dipecah: "ＧＡ Ｒ Ｕ ＤＡ ＨＯ ＫＩ", "𝐊 𝐀-𝐊-𝐈 777". */
const GAP = /^[\s\-_.·\u200B-\u200D\u2060]{1,3}$/;
const MAX_PIECE = 3;

const CIRCLED = new Map([..."①②③④⑤⑥⑦⑧⑨"].flatMap((c, i) => [[c, i + 1], [String.fromCodePoint(0x2776 + i), i + 1], [String.fromCodePoint(0x2780 + i), i + 1], [String.fromCodePoint(0x278a + i), i + 1]]) as [string, number][]);
const fold = (raw: string) => foldUnicode([...raw].map((c) => CIRCLED.get(c) ?? c).join("")).replace(/[^a-z0-9]/g, "");

const HAS_STYLED = new RegExp(STYLED, "u");
/** Jenis huruf matematis (tebal, miring, sans, …); huruf biasa = -1. */
const fontOf = (char: string) => {
  const cp = char.codePointAt(0)!;
  return cp >= 0x1d400 && cp < 0x1d6a4 ? Math.floor((cp - 0x1d400) / 52) : -1;
};

/**
 * Nama yang dieja per huruf dengan campuran huruf bergaya dan huruf biasa: "Ｐ ＵＬ Ａ Ｕ W I N", "D О 𝙍 𝐴 7 7".
 * Penggemar mengeja dengan satu jenis huruf; ejaan dengan ≥ 3 jenis huruf hanya dipakai untuk mengelabui filter.
 */
function spelledNames(text: string): { name: string; gambling: boolean }[] {
  const out: { name: string; gambling: boolean }[] = [];
  let pieces: string[] = [];
  const flush = () => {
    const raw = pieces.join("");
    const name = fold(raw);
    if (pieces.length >= 4 && HAS_STYLED.test(raw)) {
      const fonts = new Set([...raw].filter((c) => /\p{L}/u.test(c)).map(fontOf)).size;
      out.push({ name, gambling: LUCKY.test(name) || GAMBLING_SUFFIX.test(name) || (fonts >= 3 && name.length >= 7) });
    }
    pieces = [];
  };
  for (const token of text.split(/\s+/)) {
    const name = fold(token);
    // "7mungkin", "𝟩membawa": angka terakhir menempel ke kata berikutnya.
    const glued = pieces.length >= 3 ? /^(\d)[a-z]{3,}$/.exec(name)?.[1] : undefined;
    if (glued) {
      pieces.push(glued);
      flush();
    } else if (name && name.length <= MAX_PIECE && (HAS_STYLED.test(token) || /^(?:\p{Lu}|\d)$/u.test(token))) pieces.push(token);
    else flush();
  }
  flush();
  return out;
}

export function siteBrands(text: string): SiteBrand[] {
  const out = new Map<string, SiteBrand>();
  const add = (name: string, styled: boolean, gambling: boolean) => {
    if (!/^[a-z0-9]{5,24}$/.test(name) || !(styled && gambling ? /(?:.*[a-z]){3}/ : /[a-z]{3}/).test(name) || ORDINARY.test(name)) return;
    const prev = out.get(name);
    out.set(name, { name, styled: styled || !!prev?.styled, gambling: gambling || !!prev?.gambling });
  };

  const runs = [...text.matchAll(STYLED_RUN)].map((m) => {
    const end = m.index + m[0].length;
    // Angkanya kadang ditulis biasa: "𝙋𝙊𝙇𝘼𝙈𝙀𝙉𝘼𝙉𝙂88".
    const digits = /^\d{2,3}(?!\d)/.exec(text.slice(end, end + 6))?.[0] ?? "";
    return { raw: fold(m[0]) + digits, start: m.index, end: end + digits.length };
  });
  runs.forEach((run, i) => {
    const gambling = (name: string) => WITH_DIGITS.test(name) || GAMBLING_SUFFIX.test(name);
    // Nama yang tidak berbentuk situs judol hanya dilaporkan bila menonjol sendiri di kalimat biasa.
    if (gambling(run.raw) || runs.length <= 2) add(run.raw, true, gambling(run.raw));
    // "𝓟𝓤𝓛𝓐 𝓤𝓦𝓘𝓝", "𝗟𝗜𝗦𝗔 𝟭𝟯𝟴": nama dipecah spasi menjadi dua bagian.
    const next = runs[i + 1];
    if (next && /^\s+$/.test(text.slice(run.end, next.start)) && (runs.length === 2 || /^(?:4d|\d{2,3})$/.test(next.raw))) {
      const joined = run.raw + next.raw;
      if (gambling(joined) && (runs.length === 2 || LUCKY.test(joined))) add(joined, true, true);
    }
  });

  // Nama dipecah menjadi banyak potongan pendek. Kalimat bergaya biasa tidak kena: katanya lebih panjang dari MAX_PIECE.
  for (let i = 0; i < runs.length; i++) {
    let j = i;
    let name = runs[i]!.raw;
    if (name.length > MAX_PIECE) continue;
    while (runs[j + 1] && runs[j + 1]!.raw.length <= MAX_PIECE && GAP.test(text.slice(runs[j]!.end, runs[j + 1]!.start))) name += runs[++j]!.raw;
    const digits = /^[\s-]{1,2}(\d{2,3})(?!\d)/.exec(text.slice(runs[j]!.end, runs[j]!.end + 6))?.[1] ?? "";
    if (j - i >= 2) add(name + digits, true, LUCKY.test(name + digits) || GAMBLING_SUFFIX.test(name));
    i = j;
  }

  for (const run of runs) {
    const tail = LUCKY_TAIL.exec(text.slice(run.end))?.[1];
    if (tail && /^[a-z]{4,12}$/.test(run.raw)) add(run.raw + tail, true, true);
  }
  for (const name of spelledNames(text)) add(name.name, true, name.gambling);
  for (const m of text.matchAll(INTERLEAVED)) {
    const name = fold(m[0]);
    if (WITH_DIGITS.test(name) || GAMBLING_SUFFIX.test(name)) add(name, true, true);
  }
  for (const m of text.matchAll(FRAGMENTED)) {
    const name = m[0].replace(/ /g, "").toLowerCase();
    if (/^[a-z]{4,}\d{3}$/.test(name)) add(name, true, true);
  }
  for (const m of text.matchAll(BROKEN_WORD)) {
    const name = (m[1]! + m[2]!).replace(/ /g, "").toLowerCase();
    if (name.length >= 8) add(name, true, true);
  }
  for (const m of text.matchAll(GLUED_WORD)) add((m[1]! + m[2]!).replace(/ /g, "").toLowerCase(), true, true);
  for (const m of text.matchAll(CORRUPTED)) out.set(`????${m[1]}`, { name: `????${m[1]}`, styled: true, gambling: true });
  for (const m of text.matchAll(GLUED)) if (LUCKY.test(m[1]!.toLowerCase())) add(m[1]!.toLowerCase(), true, true);
  for (const m of text.matchAll(MIXED_SPLIT)) {
    const name = (m[1]! + m[2]!).toLowerCase();
    if (name.length >= 8) add(name, true, true);
  }
  for (const m of text.matchAll(SPACED)) add(m[0].replace(/ /g, "").toLowerCase(), true, true);
  for (const m of text.matchAll(MIXED_CASE)) add(m[0].toLowerCase(), true, true);
  for (const m of text.matchAll(PLAIN)) {
    const name = m[0].toLowerCase();
    if (LUCKY.test(name)) add(name, false, true);
  }
  return [...out.values()];
}
