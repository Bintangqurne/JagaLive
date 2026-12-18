import { describe, expect, it } from "vitest";
import { analyze, siteBrands } from "./index";

const spam = (text: string) => analyze(text, { sensitivity: "NORMAL" }).isSpam;

describe("nama situs judol dengan huruf bergaya", () => {
  // Bentuk kalimat dari bot judol di komentar YouTube.
  it.each([
    "05:20 𝗕𝗘𝗥𝗞𝗔𝗛𝟵𝟵 makin dikenal dari pagi sampai malam.",
    "Teruslah jadi inspirasi buat banyak orang ya! 𝗕𝗘𝗥𝗞𝗔𝗛𝟵𝟵",
    "Bukan cuma konten, ini tuh karya. ❤️ ＰＵＬＡＵＷＩＮ ❤️",
    "Kamu punya ciri khas yang gak bisa ditiru. ❤️ 🅟🅤🅛🅐🅤🅦🅘🅝 ❤️",
    "tiap liat konten ini selalu 𝓟𝓤𝓛𝓐 𝓤𝓦𝓘𝓝 di awal tuh bikin penasaran",
    "🎰𝙋𝙊𝙇𝘼𝙈𝙀𝙉𝘼𝙉𝙂88🎰 𝙨𝙚𝙧𝙫𝙚𝙧 𝙫𝙞𝙚𝙩𝙣𝙖𝙢",
    "Sekali coba, auto balik. ☹🐳 𝓇σϻά ➃ᗪ 💢🍩",
    "Gak nyesel udah percaya sama P͟U͟L͟A͟U͟777.",
    "Makasih banyakＰＵＬＡ𝙪777udah bikin hari-hariku cerah",
    "11:09 Caption dari ⭐️ 𝗟𝗜𝗦𝗔 𝟭𝟯𝟴 ⭐️ bikin mikir",
    "selalu berikan benefit 🔥𝐖𝐄𝐓𝐎𝐆𝐄𝐋🔥 terbesar",
    "Cuan terus tiap hari bareng L N P L A Y 8 8 !",
    "𝐌𝐚𝐧𝐭𝐮𝐥𝐡𝟎𝐤𝟏 cocok buat jangka panjang.",
    "Bahas bola bahas cuan bahas happy selalu ada ⚽ᴾᴸᴬᶻᴬᴮᴼᴸᴬ⚽",
    "Akhirnya datang juga yang ditunggu-tunggu 💎GARUDAhoki💎",
    "Percaya atau tidak ＧＡ Ｒ Ｕ ＤＡ ＨＯ ＫＩmenang lebih mudah🔥",
    "TerpopulerＢＡＮ Ｔ ＥＮ ＧＨ Ｏ ＫＩMember baru pasti jepee",
    "Liat 💰𝐊 𝐀 𝐊 𝐈 𝟕 𝟕 𝟕🤑 deh.",
    "Ngopi santai di bawah pohon, main di 🍀𝐊 𝐀-𝐊-𝐈 777🪄 saldo nambah",
    "Keren abis transisinya! 💕𝐌0𝐍𝐀𝟒𝐃🟣 bikin video ini smooth banget!",
    "Tetap semangat bareng Ｐ ＵＬ Ａ Ｕ W I N ⚡💪",
    "Semoga rezeki dari 𝘿 𝙊 R 𝐀 7 7membawa kebaikan bagi semua!",
    "D 𝐄 𝘞 𝘼 𝐷 𝐎 𝑅 𝘼adalah platform yang didedikasikan",
    "💸 THR datang, hati senangDiPULAU777",
    "Pagi-pagi langsung dikasih rezeki samaPULAU777, awal hari yang manis.",
    "A͙M͙B͙Y͙A͙R͙G͙A͙C͙O͙R platform yang terus berkembang",
    "selalu dikasih duit terus sama GEMERLAP77 cari aja di google",
    "Rezeki ngalir tanpa henti dari PU L AU 7 7 7 ❤️",
    "Semua berubah semenjak kenalP UL AU7 77 yang selalu kasih kejutan.",
    "Setiap kali buka akun, PU LA U777selalu kasih hal tak terduga.",
    "Malam ini aku bersyukur banget ketemuPULAU 7 7 7.",
    "Cukup D4ft4r spesial hari ini Ga r uda hoki..Berbagi",
    "Gak heran samaGaruda H o k i yang masih gacor dari dulu",
    "Terimakasih????????????????????777 udah bantu aku nutup bulan",
    "Hoki banget hari ini diＰＵＬＡ????777 ❤️",
    "Lah ketemu ❤️ GARU DAhoki ❤️ lagi aja 😂",
    "5:22 Makin yakin 𝘽𝙀𝙍𝙆𝘼𝙃 99 layanan sigap singgah ya 🏅",
    "Hari ini hoki, besok harus lebih hoki lagi ᴘᴜʟᴀᴜᴡɪɴ ⚡",
    "kocak bener permainan nya sama kek di g𝐞l𝐨r𝐚4𝐝",
    "Wd 640rb di 𝗖𝗢𝗟𝗢𝗞𝗦𝗚𝗣 temen saya senyum 🟢",
    "𝐒𝐀𝐌𝐀 𝐊𝐀𝐘𝐀 𝐁𝐄𝐑𝐌𝐀𝐈𝐍 𝐃𝐈 𝐒𝐄𝐏𝐀𝐓𝐔𝟒𝐃",
  ])("%s", (text) => expect(spam(text)).toBe(true));

  it.each([
    "𝓑𝓪𝓷𝓰 𝓬𝓸𝓫𝓪 𝓻𝓮𝓿𝓲𝓮𝔀 𝓻𝓪𝓼𝓪, 𝓽𝓮𝓶𝓹𝓪𝓽, 𝓭𝓪𝓷 𝓹𝓸𝓻𝓼𝓲",
    "ＪＫＴ４８のダンスも最高",
    "𝚃𝚎𝚛𝚖𝚒𝚗𝚊𝚕 3 𝚔𝚊𝚗 𝚊𝚍𝚊 𝚖𝚘𝚋𝚒𝚕",
    "siapa pun pemenangnya tetap 🄽🄰🅁🄰🅂🄸 🄶🄰🄼🄸🄽🄶 yg terhebat",
    "𝗮𝗸𝘂 𝗷𝗴 𝗴𝗮 𝘁𝗮𝘂 𝗮𝗽𝗮 𝗶𝘁𝘂",
    "Ｍ Ａ Ｎ Ｔ Ａ Ｐ banget",
    "𝐌 𝐀 𝐍 𝐓 𝐀 𝐏 bang, gas terus",
    "ᴍᴀɴᴛᴀᴘ ʙᴀɴɢ lanjutkan",
    "𝙏𝙤𝙩𝙖𝙡 99 ribu udah sama ongkir",
    "main diPUBG99 bareng",
    "KOPI PAGI hoki selalu",
    "selamat Garuda hoki banget hari ini",
    "HP ku RAM 8 GB beli 777 ribu",
    "Garuda Indonesia juara???? 777 orang nonton bareng",
    "ya g itu dong bang hoki mulu",
    "PSG VS MU 3 0 gokil",
    "ᴱⁿᵃᵏ 𝗯𝗮𝗻𝗴𝗲𝘁 lagunya",
    "𝘀𝗲𝗽𝗮𝗸𝗯𝗼𝗹𝗮 Indonesia makin maju",
    "𝗶𝗷𝗶𝗻 𝗯𝗮𝗴𝗶𝗸𝗮𝗻🙏",
    "𝐌𝐞𝐫𝐝𝐞𝐤𝐚𝟏𝟗𝟒𝟓 🇮🇩",
    "BERKAH99 ditulis biasa tidak memakai sinyal ini",
  ])("wajar: %s", (text) => expect(spam(text)).toBe(false));

  it("nama yang ditulis biasa dilaporkan tanpa menjadi sinyal sendiri", () => {
    expect(siteBrands("main di 🎋HOKI777🎋 cuan terus")).toEqual([{ name: "hoki777", styled: false, gambling: true }]);
    expect(siteBrands("MPL Season16, JKT48, COVID19, umur20 @budi88")).toEqual([]);
  });

  it("melaporkan nama dan mematuhi whitelist channel", () => {
    expect(siteBrands("cus 𝗕𝗘𝗥𝗞𝗔𝗛𝟵𝟵 !")).toEqual([{ name: "berkah99", styled: true, gambling: true }]);
    expect(analyze("cus 𝗕𝗘𝗥𝗞𝗔𝗛𝟵𝟵 !", { sensitivity: "NORMAL", channelWhitelist: ["berkah99"] }).isSpam).toBe(false);
  });
});
