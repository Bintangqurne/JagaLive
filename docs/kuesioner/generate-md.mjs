// Membuat kuesioner.md dari survey.gs (satu sumber pertanyaan untuk formulir dan dokumen).
// Jalankan: node docs/kuesioner/generate-md.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const source = fs.readFileSync(path.join(here, "survey.gs"), "utf8");

// survey.gs hanya mendefinisikan konstanta dan fungsi di level atas, jadi aman dievaluasi di Node.
const { SURVEY, jumlahPertanyaan } = new Function(`${source}\nreturn { SURVEY, jumlahPertanyaan };`)();

// ───────────────────────────── Pemeriksaan struktur ─────────────────────────────
const problems = [];
const ids = new Set();
const sectionIds = new Set(SURVEY.sections.map((s) => s.id));
for (const section of SURVEY.sections) {
  if (section.afterPreviousGoTo && !sectionIds.has(section.afterPreviousGoTo)) problems.push(`${section.id}: afterPreviousGoTo tidak valid`);
  for (const q of section.questions) {
    if (ids.has(q.id)) problems.push(`ID ganda: ${q.id}`);
    ids.add(q.id);
    if (!q.id.startsWith(section.id)) problems.push(`${q.id} berada di bagian ${section.id}`);
    if (["radio", "checkbox", "dropdown"].includes(q.t) && !(q.opts?.length >= 1)) problems.push(`${q.id}: tanpa opsi`);
    if (["grid", "checkgrid"].includes(q.t) && !(q.rows?.length && q.cols?.length)) problems.push(`${q.id}: grid tanpa baris/kolom`);
    if (q.t === "scale" && !(Array.isArray(q.scale) && q.scale[0] < q.scale[1])) problems.push(`${q.id}: skala tidak valid`);
    for (const opt of q.opts ?? []) {
      if (typeof opt !== "string" && !sectionIds.has(opt.go)) problems.push(`${q.id}: lompat ke bagian tak dikenal (${opt.go})`);
    }
    if (q.t === "radio" && q.other && (q.opts ?? []).some((o) => typeof o !== "string")) problems.push(`${q.id}: opsi "lainnya" tidak boleh dicampur lompatan`);
  }
}
if (problems.length) {
  console.error("Struktur kuesioner bermasalah:\n- " + problems.join("\n- "));
  process.exit(1);
}

// ───────────────────────────── Dokumen ─────────────────────────────
const TYPE_LABEL = {
  radio: "Pilihan ganda",
  checkbox: "Kotak centang",
  dropdown: "Dropdown",
  scale: "Skala",
  grid: "Kisi (pilih 1 per baris)",
  checkgrid: "Kisi (boleh banyak)",
  text: "Teks singkat",
  number: "Angka (Rp)",
  paragraph: "Paragraf",
};

const esc = (text) => String(text).replace(/\|/g, "\\|").replace(/\n/g, "<br>");

function answers(q) {
  switch (q.t) {
    case "radio":
    case "checkbox":
    case "dropdown": {
      const list = q.opts.map((o) => (typeof o === "string" ? o : `${o.l} → lompat ke Bagian ${o.go}`));
      if (q.other) list.push("Lainnya: …");
      return list.map(esc).join("<br>");
    }
    case "scale":
      return `${q.scale[0]} = ${q.scale[2]} … ${q.scale[1]} = ${q.scale[3]}`;
    case "grid":
    case "checkgrid":
      return `Baris: ${q.rows.map((r, i) => `(${i + 1}) ${esc(r)}`).join("; ")}<br>Kolom: ${q.cols.map(esc).join(" / ")}`;
    default:
      return "(isian bebas)";
  }
}

const total = jumlahPertanyaan();
const perSection = SURVEY.sections.map((s) => `${s.id} (${s.questions.length})`).join(", ");

const out = [];
out.push(`# ${SURVEY.title}`);
out.push("");
out.push("Kuesioner untuk menilai masalah spam judi online dan black campaign di live chat YouTube, sekaligus menilai konsep dan demo **JagaLive**.");
out.push("");
out.push("## Ringkasan");
out.push("");
out.push(`- **Jumlah pertanyaan:** ${total} (per bagian: ${perSection}). Satu kisi dihitung satu pertanyaan, jadi jumlah butir jawabannya lebih banyak.`);
out.push("- **Waktu pengisian:** kreator ±15 menit (+5 menit bila mencoba demo di bagian G), penonton ±5 menit.");
out.push("- **Percabangan:** pertanyaan A5 mengarahkan responden. Kreator/moderator/manajer mengisi B–H lalu J. Penonton mengisi I lalu J. Yang belum pernah menonton live langsung ke J. Yang belum mencoba demo di G0 melewati G.");
out.push("- **Responden sasaran:** kreator/streamer YouTube, moderator, dan tim kreator (utama), plus penonton live (pembanding). Saran minimal 30 kreator dan 30 penonton agar angkanya cukup stabil untuk dilaporkan; tulis jumlah dan cara pengambilan sampel di laporan.");
out.push("");
out.push("## Tujuan dan hipotesis riset");
out.push("");
out.push("Kriteria di kolom terakhir hanya contoh; sesuaikan dengan kebutuhan laporanmu.");
out.push("");
out.push("| Kode | Hipotesis | Pertanyaan yang menjawab | Contoh kriteria |");
out.push("|---|---|---|---|");
out.push("| Hip-1 | Spam judol sering terjadi dan berdampak nyata pada kreator live | C1–C11 | ≥ 60% kreator mengalaminya sedikitnya sebulan sekali; rata-rata dampak (C7) ≥ 3,5 dari 5 |");
out.push("| Hip-2 | Cara penanganan saat ini belum memadai | D1–D11 | Efektivitas (D2) dan kepuasan (D3) rata-rata ≤ 3; kendala terbanyak adalah penyamaran dan pembaruan manual |");
out.push("| Hip-3 | Black campaign nyata pada kreator yang berjualan | E1–E6, B8 | ≥ 30% yang berjualan pernah mengalaminya; mayoritas setuju ada dampak ke kepercayaan pembeli (E4) |");
out.push("| Hip-4 | Batas antara kritik dan serangan perlu dikalibrasi, dan transparansi penting | E7–E10, I10–I12 | Pesan hinaan/tuduhan dipilih “Hapus” oleh mayoritas; kritik sopan dipilih “Biarkan/Tandai” |");
out.push("| Hip-5 | Konsep JagaLive diminati dan dipercaya | F1–F13 | ≥ 50% memberi skor minat (F2) 4–5; kenyamanan memberi akses bot (F6) rata-rata ≥ 3,5 |");
out.push("| Hip-6 | Demo mudah dipakai | G1–G9 | Skor SUS rata-rata ≥ 68; NPS > 0 |");
out.push("| Hip-7 | Harga paket dapat diterima | H1–H14 | Rentang harga yang dapat diterima (Van Westendorp) mencakup Rp99.000; ≥ 30% memilih paket berbayar (H5) |");
out.push("");
out.push("## Panduan analisis");
out.push("");
out.push("- **System Usability Scale (G3):** ubah jawaban 1–5 menjadi skor 0–4. Butir ganjil (1,3,5,7,9): jawaban − 1. Butir genap (2,4,6,8,10): 5 − jawaban. Jumlahkan lalu kalikan 2,5 (hasil 0–100). Rata-rata 68 dianggap cukup; di atas 80 sangat baik.");
out.push("- **NPS (G9):** persentase penjawab 9–10 (promotor) dikurangi persentase penjawab 0–6 (detraktor).");
out.push("- **Rentang harga (H1–H4, Van Westendorp):** gambar empat kurva kumulatif. Titik potong “terlalu murah × mahal” dan “murah × terlalu mahal” membatasi rentang harga yang dapat diterima; titik potong “terlalu murah × terlalu mahal” adalah harga optimal.");
out.push("- **Kalibrasi mesin (E7 dan I12):** hitung persentase “Hapus / Tandai / Biarkan” per pesan. Pesan dengan jawaban terbelah (tidak ada yang > 60%) adalah kasus abu-abu; pertimbangkan membuatnya “tandai untuk ditinjau” alih-alih menghapus otomatis. Bandingkan jawaban kreator dengan penonton.");
out.push("- **Ambang kualitas (F8, F9, D11):** tentukan akurasi minimal dan salah-hapus maksimal yang disebut mayoritas, lalu bandingkan dengan hasil uji mesin (lihat laporan uji di README).");
out.push("- **Pemisahan segmen:** bandingkan hasil menurut ukuran channel (B2/B6) dan apakah berjualan (B8). Kreator berjualan seharusnya lebih peduli pada perlindungan merek (E10).");
out.push("");
out.push("## Etika dan privasi");
out.push("");
out.push("- Responden menyetujui partisipasi dan batas usia di pertanyaan A1. Jawaban anonim; kontak (J3) opsional dan terpisah dari jawaban lain saat dilaporkan.");
out.push("- Pertanyaan I6 (pernah mengeklik tautan judol) sensitif, sehingga disediakan opsi “Lebih baik tidak menjawab”. Jangan melaporkan jawaban perorangan.");
out.push("- Laporkan juga keterbatasan: sampel nonprobabilitas, bias penjawab (yang tertarik topik lebih mungkin mengisi), dan jawaban yang dilaporkan sendiri.");
out.push("");
out.push("## Cara membuat Google Form dari file ini");
out.push("");
out.push("1. Buka <https://script.google.com> lalu buat proyek baru.");
out.push("2. Tempel seluruh isi `docs/kuesioner/survey.gs`, lalu ganti `DEMO_URL` dengan alamat demo JagaLive.");
out.push("3. Pilih fungsi `buatFormulir`, tekan **Jalankan**, izinkan akses. Tautan formulir dan spreadsheet jawaban muncul di log.");
out.push("4. Buka formulir, tekan **Pratinjau**, dan uji dua alur: pilih “Kreator…” lalu “Penonton…” di A5.");
out.push("5. Bila ingin mengubah pertanyaan, edit objek `SURVEY` di `survey.gs`, jalankan ulang (dibuat formulir baru), dan jalankan `node docs/kuesioner/generate-md.mjs` agar dokumen ini ikut diperbarui.");
out.push("");
out.push("**Versi ringkas** (±7 menit) bila waktu responden terbatas: A, C1–C8, D1–D4, E1, E7, F1–F2, F6, H5, J. Di formulir, hapus pertanyaan lain atau jadikan tidak wajib.");
out.push("");
out.push("---");
out.push("");
out.push("# Daftar pertanyaan");
out.push("");
out.push("> **Judul formulir:** " + SURVEY.title);
out.push(">");
out.push("> " + SURVEY.description.replace(/\n/g, "\n> "));
out.push("");

for (const section of SURVEY.sections) {
  out.push(`## ${section.title}`);
  out.push("");
  if (section.intro) {
    out.push(...section.intro.split("\n").map((line) => `> ${line}`.trimEnd()));
    out.push("");
  }
  if (section.afterPreviousGoTo) out.push(`*Bagian ini dilewati oleh responden kreator (mereka lanjut ke Bagian ${section.afterPreviousGoTo}).*`, "");
  out.push("| No | Pertanyaan | Jenis | Wajib | Jawaban |");
  out.push("|---|---|---|---|---|");
  for (const q of section.questions) {
    const title = q.help ? `${esc(q.q)}<br><sub>${esc(q.help)}</sub>` : esc(q.q);
    out.push(`| ${q.id} | ${title} | ${TYPE_LABEL[q.t]}${q.max ? ` (maks. ${q.max})` : ""} | ${q.req ? "Ya" : "Tidak"} | ${answers(q)} |`);
  }
  out.push("");
}

fs.writeFileSync(path.join(here, "kuesioner.md"), out.join("\n"), "utf8");
console.log(`kuesioner.md dibuat: ${total} pertanyaan, ${SURVEY.sections.length} bagian.`);
