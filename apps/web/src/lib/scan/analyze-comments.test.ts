import { describe, expect, it } from "vitest";

import { NORMAL_MESSAGES, SPAM_MESSAGES } from "../../../../../packages/detection/src/corpus";
import { analyzeComments, describeSignal, hasTrailingDigits, judolVerdict, normalizeForMatch, type ScanComment } from "./analyze-comments";
import { sampleComments } from "./sample";
import { parseYouTubeVideoId } from "./youtube-url";

const NOW = Date.parse("2026-12-17T12:00:00Z");
let seq = 0;
const c = (authorName: string, text: string, minutesAgo = 10, channelId?: string): ScanComment => ({
  id: `id${seq++}`,
  authorName,
  authorChannelId: channelId ?? `UC${authorName}`,
  text,
  publishedAt: new Date(NOW - minutesAgo * 60_000).toISOString(),
});

describe("parseYouTubeVideoId", () => {
  it.each([
    ["https://www.youtube.com/watch?v=OXr9HwyYqaI", "OXr9HwyYqaI"],
    ["https://youtube.com/watch?app=desktop&v=OXr9HwyYqaI&t=30s", "OXr9HwyYqaI"],
    ["youtu.be/OXr9HwyYqaI?si=abc", "OXr9HwyYqaI"],
    ["https://m.youtube.com/watch?v=OXr9HwyYqaI", "OXr9HwyYqaI"],
    ["https://www.youtube.com/shorts/OXr9HwyYqaI", "OXr9HwyYqaI"],
    ["https://www.youtube.com/live/OXr9HwyYqaI?feature=share", "OXr9HwyYqaI"],
    ["https://www.youtube.com/embed/OXr9HwyYqaI", "OXr9HwyYqaI"],
    ["OXr9HwyYqaI", "OXr9HwyYqaI"],
  ])("%s", (url, id) => expect(parseYouTubeVideoId(url)).toBe(id));

  it.each(["https://evil.com/watch?v=OXr9HwyYqaI", "https://www.youtube.com/@channel", "bukan link", "https://youtu.be/pendek"])(
    "menolak %s",
    (url) => expect(parseYouTubeVideoId(url)).toBeNull(),
  );
});

describe("analyzeComments", () => {
  it("komentar wajar: tidak ada judol, koordinasi rendah", () => {
    const r = analyzeComments(
      [c("@a", "onic pasti menang👍"), c("@b", "Gacor gen fm."), c("@c", "Mantap bang"), c("@d", "Mantap bang"), c("@e", "Mantap bang")],
      [],
      NOW,
    );
    expect(r.judol.count).toBe(0);
    expect(r.coordination.level).toBe("rendah");
  });

  it("komentar yang mengecam/membahas judi bukan judol; promosi tetap judol", () => {
    const talk = [
      "Kasih hukuman seumur hidup supaya ada rasa ketakutan bagi bandar, jgn pemainya yg ditangkapi",
      "Negara seakan-akan memfasilitasi judi online. Saya SGT muak dgn ini semua.",
      "Sereeeet semua yg terlibat . Brantas kasus judi on line sampai tuntas.",
      "Apa kabar tahun 2045 cerah apa gimana? Kalau judi online masih bergentayangan sampai hari ini",
      "bandar judi online harus ditangkap semua",
      // dari kolom komentar video bertema judol (YouTube asli)
      "Brantas pak, ini situs Judi online yg saya tahu... Udintogel, Zara4d, Playbook88 dll",
      "Semoga Admin slot bandar slot Cepat dapat karma, Aamiin",
      "Percuma, menang pun ga dibayar di situs joni togel",
      "Pantesan saya main berbulan bulan main DISITUS Ina togel..ingin menang nunggu kalah sampai 3 bulan",
      "Kenapa situs mawarslot banyak yg maen disitu pdhl situs bodong gak ada menang2nya",
      "Depo 250k di broker apa?",
      "https://youtube.com/shorts/abc Begini kata2nya pemerintah soal judol",
      "kapan tangkap orang2 seperti ini, ini nama nama situs yang bikin masarakat rugi, daftar pertama, aseantogel, koreatoto, togel158 tolong di hapus",
      "Presiden aja gak berani nutup akses untuk judi 0nl!ne Apalagi rakyat yang gak punya kekuasaan",
      "Yang main hindari stitus indoslot303 akun penipu menang gak dibayar",
      "menangkap para bandar..tinggal join sama pihak bank aja..kan suka di terterakan tuh no rekening buat depositnya",
    ];
    const r = analyzeComments(talk.map((t, i) => c(`@warga${i}`, t)), [], NOW);
    expect(r.judol.count).toBe(0);
    for (const promo of [
      "judi online terpercaya daftar sekarang cek bio",
      "Jangan bilang gue gak kasih tahu ya... 𝐏𝐒𝐓𝐎𝐓𝐎𝟗𝟗 lagi rame banget!",
      "awalnya kalah terus, sejak main di situs ini langsung jp maxwin, cek bio",
      "s l o t gacor hari ini wd 2jt",
    ]) {
      expect(analyzeComments([c("@x", promo)], [], NOW).judol.count, promo).toBe(1);
    }
  });

  it("nama akun saja tidak membuat komentar dicap judol", () => {
    const r = analyzeComments([c("@abdillahsoetoto949", "😢"), c("@abutoto2570", "Semrawut pemerintahan ga jelas")], [], NOW);
    expect(r.judol.count).toBe(0);
  });

  it("menangkap judol yang disamarkan beserta alasannya", () => {
    const r = analyzeComments([c("@x", "sl0t g4c0r maxw1n depo 10rb wd 2jt cek bio"), c("@y", "videonya bagus")], [], NOW);
    expect(r.judol.count).toBe(1);
    expect(r.judol.comments[0]!.reasons.length).toBeGreaterThan(0);
    // alasan untuk publik tidak berisi pola regex mentah
    for (const reason of r.judol.comments[0]!.reasons) expect(reason).not.toMatch(/[\\()[\]|+*?]/);
  });

  it("kelompok komentar hampir sama dari ≥ 3 akun dalam waktu singkat → koordinasi tinggi", () => {
    const text = "Kebijakan ini paling tepat untuk rakyat kecil, yang menolak pasti tidak paham kondisi negara";
    const r = analyzeComments(
      [
        c("@satu12345", text, 9),
        c("@dua", `${text}!!`, 7),
        c("@tiga", text.toUpperCase(), 5),
        c("@empat", text.replace("pasti", "berarti"), 3),
        c("@lima", `${text} 👍`, 1),
        c("@lain", "Menurutku narasumbernya kurang data, perlu sumber yang lebih jelas soal angka subsidi", 2),
      ],
      [{ channelId: "UC@dua", createdAt: new Date(NOW - 10 * 86_400_000).toISOString(), videoCount: 0 }],
      NOW,
    );
    expect(r.coordination.clusters).toHaveLength(1);
    const k = r.coordination.clusters[0]!;
    expect(k.authors).toBe(5);
    expect(k.judol).toBe(false);
    expect(k.reasons.join(" ")).toMatch(/dalam \d+ menit/);
    expect(k.members.find((m) => m.authorName === "@dua")!.accountFlags).toEqual(expect.arrayContaining(["belum punya video", expect.stringMatching(/akun baru/)]));
    expect(k.members.find((m) => m.authorName === "@satu12345")!.accountFlags).toContain("nama berakhiran deret angka");
    expect(r.coordination.level).toBe("tinggi");
  });

  it("komentar pemilik channel (tautan promosi) tidak dihitung judol", () => {
    const promo = c("@tempovideochannel", "Dukung jurnalisme kami dengan berlangganan. Klik di sini https://s.id/langganan", 5, "UCowner");
    expect(analyzeComments([promo], [], NOW).judol.count).toBe(1);
    expect(analyzeComments([promo], [], NOW, { ownerChannelId: "UCowner" }).judol.count).toBe(0);
  });

  it("pemilik channel yang mengulang tautannya tidak dihitung akun pengulang", () => {
    const text = "Coba cek video lanjutannya di sini ya teman teman https://youtu.be/abc biar paham";
    const own = [30, 20, 10].map((m) => c("@pemilik", text, m, "UCowner"));
    expect(analyzeComments(own, [], NOW).coordination.repeatAuthors).toHaveLength(1);
    expect(analyzeComments(own, [], NOW, { ownerChannelId: "UCowner" }).coordination.repeatAuthors).toHaveLength(0);
  });

  it("dua akun saja belum dianggap kelompok", () => {
    const text = "Kebijakan ini paling tepat untuk rakyat kecil, yang menolak pasti tidak paham kondisi negara";
    const r = analyzeComments([c("@a", text), c("@b", text)], [], NOW);
    expect(r.coordination.clusters).toHaveLength(0);
  });

  it("satu akun mengulang komentar yang sama ≥ 3 kali", () => {
    const text = "Tolong share video ini sebanyak-banyaknya biar semua orang tahu kebenarannya";
    const r = analyzeComments([c("@m", text, 30, "UCm"), c("@m", text, 20, "UCm"), c("@m", text, 10, "UCm")], [], NOW);
    expect(r.coordination.repeatAuthors[0]).toMatchObject({ authorName: "@m", comments: 3 });
    expect(r.coordination.level).toBe("sedang");
  });

  it("kelompok spam judol dilabeli kampanye judol, tidak dihitung sebagai opini", () => {
    const spam = "s l o t gacor maxwin hari ini depo 10rb langsung wd cek bio sekarang";
    const r = analyzeComments([c("@j1", spam), c("@j2", spam), c("@j3", spam)], [], NOW);
    expect(r.coordination.clusters[0]!.judol).toBe(true);
    expect(r.coordination.share).toBe(0);
    expect(r.coordination.level).toBe("sedang");
    expect(r.coordination.summary).toBe("Ditemukan 1 kampanye promosi judol dari banyak akun.");
  });

  it("data contoh menampilkan ketiga temuan", () => {
    const { comments, authors } = sampleComments(NOW);
    const r = analyzeComments(comments, authors, NOW);
    expect(r.judol.count).toBe(3);
    expect(r.coordination.clusters.filter((k) => !k.judol)).toHaveLength(1);
    expect(r.coordination.repeatAuthors).toHaveLength(1);
    expect(r.coordination.level).toBe("tinggi");
  });
});

describe("kampanye nama situs dengan huruf bergaya", () => {
  it("kalimat berbeda dari banyak akun tetap dikelompokkan sebagai kampanye judol", () => {
    const texts = ["05:20 𝗕𝗘𝗥𝗞𝗔𝗛𝟵𝟵 makin dikenal dari pagi sampai malam.", "Ini baru YouTuber idola! 🌍 𝗕𝗘𝗥𝗞𝗔𝗛𝟵𝟵 🌍", "𝗕𝗘𝗥𝗞𝗔𝗛𝟵𝟵 Terbaik dahh", "Gas terus kak 𝗕𝗘𝗥𝗞𝗔𝗛𝟵𝟵", "Kapan nih join ⭐ 𝗕𝗘𝗥𝗞𝗔𝗛𝟵𝟵"];
    const r = analyzeComments(texts.map((x, i) => c(`@bot${i}`, x)), [], NOW);
    expect(r.judol.count).toBe(5);
    expect(r.coordination.clusters).toHaveLength(1);
    expect(r.coordination.clusters[0]).toMatchObject({ judol: true, authors: 5 });
    expect(r.coordination.level).toBe("tinggi");
    expect(r.coordination.summary).toContain("kampanye promosi judol");
  });
  it("nama situs yang disebut banyak akun ditampilkan sebagai pola, tanpa mencap keluhannya judol", () => {
    const texts = ["hapus judi online web udah lama masih aktif aja SQUAD777", "TOLONG BERANTAS JUDI ONLINE terutama SQUAD777", "HILANGKAN JUDI ONLINE SQUAD777", "tolong hapuskan judi online web SQUAD777", "temen gue makin parah kecanduan judi, rugi terus di squad777", "susah berhenti, rugi main disquad777"];
    const r = analyzeComments(texts.map((t, i) => c(`warga${i}`, t, i * 600)), [], NOW);
    expect(r.judol.count).toBe(0);
    expect(r.coordination.clusters).toHaveLength(1);
    expect(r.coordination.clusters[0]).toMatchObject({ judol: false, authors: 6, site: "squad777" });
    expect(r.coordination.summary).toContain("bisa jadi promosi terselubung");
    // Beberapa penonton mengeluhkan situs yang sama itu wajar.
    expect(analyzeComments(texts.slice(0, 4).map((t, i) => c(`warga${i}`, t, i * 600)), [], NOW).coordination.clusters).toHaveLength(0);
  });
  it("nama situs berhuruf biasa dihitung promosi hanya dalam konteks main/menang", () => {
    for (const x of ["main di 🎋HOKI777🎋 cuan terus", "Kapan Lagi Main Modal Receh Tapi WD GEDE Kalo Bukan Di ASIAGAMING777", "MantappPulau777,2hari gua menang gedeee tross"]) expect(judolVerdict(x), x).not.toBeNull();
    for (const x of ["Jangan maen disitu GELAY88, itu situs penipuan. Jp kagak dibayar malah diblokir", "berkahwin88 asli bangsat", "Kak cobain mie jebew Mrzeet88 Leuwiliang Bogor", "Nama situs nya Mbs4d"]) expect(judolVerdict(x), x).toBeNull();
  });
  it("cerita, pertanyaan, dan keluhan pemain bukan promosi", () => {
    for (const x of [
      "Magic777slot menang 15juta apa bisa ditarik? Soalnya harus depo 30k dulu katanya. Yg paham mohon jawabannya",
      "kalau aku deposit 200 ribu total 10 ribu smpe 20x dan terhitung menang cumn 320 ribu berarti cumn 120 ribu menang",
      "Probet88 judol..",
      "Judi itu haram tp klo maxwin huu harumm",
      "fokus ngonten trading aja pasti cuan dari adsanse😅",
    ]) expect(judolVerdict(x), x).toBeNull();
  });
});

describe("nama situs dari kampanye di video yang sama", () => {
  const at = (i: number, text: string) => ({ id: `k${i}`, authorName: `@akun${i}x`, authorChannelId: `UC${i}`, text, publishedAt: new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString() });

  it("ikut ditandai walau ditulis biasa, tetapi keluhan penonton tidak", () => {
    const r = analyzeComments([
      at(1, "Seru banget videonya 💎GARUDAhoki💎 bikin semangat"),
      at(2, "Gak pernah bosan ❤️GARUDAhoki❤️ tiap malam"),
      at(3, "Akhirnya yang ditunggu 💎GARUDAhoki💎"),
      at(4, "Seriusan spesial hari ini Ga r uda hoki..berbagi terus"),
      at(5, "komennya isinya garudahoki semua, bot semua ini"),
      at(6, "videonya keren bang, lanjut terus"),
    ]);
    expect([...r.judol.commentIds].sort()).toEqual(["k1", "k2", "k3", "k4"]);
  });
});

describe("judolVerdict pada korpus mesin deteksi", () => {
  it("spam judol tetap tertangkap (≥ 90%)", () => {
    const missed = SPAM_MESSAGES.filter((m) => !judolVerdict(m));
    expect(missed.length / SPAM_MESSAGES.length, `lolos: ${JSON.stringify(missed)}`).toBeLessThanOrEqual(0.1);
  });
  it("pesan wajar tidak tertangkap", () => {
    expect(NORMAL_MESSAGES.filter((m) => judolVerdict(m))).toEqual([]);
  });
});

describe("helper", () => {
  it("normalizeForMatch menyamakan huruf fancy, tautan, dan tanda baca", () => {
    expect(normalizeForMatch("𝐊𝐄𝐁𝐈𝐉𝐀𝐊𝐀𝐍 ini, TEPAT!! https://x.co/a @someone")).toBe("kebijakan ini tepat");
  });
  it("describeSignal", () => {
    expect(describeSignal({ layer: "REGEX", rule: "s+l+o+t+\\s*(gacor|online)", strength: 0.9 })).toBe("kalimat promosi judol");
    expect(describeSignal({ layer: "KEYWORD", rule: "maxwin", strength: 0.9 })).toBe("kata “maxwin”");
    expect(describeSignal({ layer: "KEYWORD", rule: "nama akun: gacor", strength: 0.4 })).toBe("nama akun memuat “gacor”");
    expect(describeSignal({ layer: "LINK", rule: "tautan terdeteksi", strength: 0.3 })).toBe("tautan terdeteksi");
  });
  it("hasTrailingDigits", () => {
    expect(hasTrailingDigits("@wargabiasa48812")).toBe(true);
    expect(hasTrailingDigits("@rina2")).toBe(false);
  });
});
