/**
 * Kuesioner JagaLive: spam judi online dan black campaign di live chat YouTube.
 *
 * CARA PAKAI (±2 menit):
 *  1. Buka https://script.google.com lalu pilih "Proyek baru".
 *  2. Hapus isi Code.gs, tempel SELURUH isi file ini.
 *  3. Ganti DEMO_URL di bawah dengan alamat demo JagaLive (Vercel) milikmu.
 *  4. Pilih fungsi `buatFormulir` di menu atas, tekan "Jalankan", lalu izinkan akses saat diminta.
 *  5. Buka tab "Eksekusi/Log": di sana tertulis tautan edit, tautan responden, dan spreadsheet jawaban.
 *  6. Buka formulir, tekan "Pratinjau", lalu coba alur Kreator dan alur Penonton.
 *
 * Data pertanyaan ada di objek SURVEY; ubah teks di sana bila perlu, lalu jalankan ulang
 * (setiap eksekusi membuat formulir BARU, jadi formulir lama tidak berubah).
 */

const DEMO_URL = "https://GANTI-DENGAN-URL-DEMO-KAMU.vercel.app";

// ───────────────────────────── Skala dan opsi yang dipakai berulang ─────────────────────────────

const SETUJU = ["Sangat tidak setuju", "Tidak setuju", "Netral", "Setuju", "Sangat setuju"];
const PENTING = ["Tidak penting", "Kurang penting", "Cukup penting", "Penting", "Sangat penting"];
const FREKUENSI = ["Tidak pernah", "Pernah 1–2 kali", "Sebulan sekali", "Beberapa kali sebulan", "Hampir setiap live"];
const TINDAKAN_PESAN = ["Hapus", "Tandai untuk ditinjau", "Biarkan"];

/** Contoh pesan untuk uji kalibrasi: "ProdukKu" mewakili produk/merek milik kreator. */
const CONTOH_PESAN = [
  "“ProdukKu jelek banget, jangan beli!”",
  "“Penipu! ProdukKu cuma bisa ngibul”",
  "“Mending pakai merek lain daripada ProdukKu”",
  "“ProdukKu vs kompetitor, jelas kompetitor menang”",
  "“ProdukKu gak jelek kok, malah bagus”",
  "“Kak, ProdukKu masih ada stok?”",
  "“Kecewa, ProdukKu rusak setelah seminggu. Ada garansi nggak?”",
  "“Game ini jelek banget alurnya”",
  "“ProdukKu agak mahal dibanding yang lain, ada diskon nggak?”",
];

// ───────────────────────────── Isi kuesioner ─────────────────────────────
// Jenis pertanyaan (t): radio, checkbox, dropdown, scale, grid, checkgrid, text, number, paragraph.
// Opsi boleh berupa teks atau { l: "teks", go: "ID_BAGIAN" } untuk melompat ke bagian lain.

const SURVEY = {
  title: "Survei: Spam Judi Online & Serangan terhadap Merek di Live Chat YouTube",
  description:
    "Halo! Kami sedang meneliti masalah spam judi online (judol) dan serangan terhadap produk/merek (black campaign) di live chat YouTube, serta menilai sebuah solusi bernama JagaLive.\n\n" +
    "• Untuk siapa: kreator/streamer, moderator, tim kreator, dan penonton live YouTube.\n" +
    "• Waktu: ±15 menit untuk kreator (+5 menit bila mencoba demo), ±5 menit untuk penonton.\n" +
    "• Privasi: jawaban anonim dan hanya dipakai untuk tugas mata kuliah. Kontak hanya diisi bila kamu bersedia dihubungi.\n" +
    "• Tidak ada jawaban benar atau salah; jawab sesuai pengalamanmu.\n\nTerima kasih sudah membantu!",
  confirmation: "Terima kasih! Jawabanmu sangat membantu penelitian kami.",
  sections: [
    // ═════════════════════════ A ═════════════════════════
    {
      id: "A",
      title: "Bagian A. Persetujuan dan profil responden",
      intro: "Bagian ini untuk semua responden.",
      questions: [
        {
          id: "A1",
          t: "checkbox",
          q: "Persetujuan partisipasi",
          help: "Centang untuk melanjutkan.",
          req: true,
          opts: [
            "Saya bersedia berpartisipasi, memahami bahwa jawaban saya dipakai hanya untuk tugas mata kuliah, dan saya berusia minimal 17 tahun (atau memiliki izin orang tua/wali).",
          ],
        },
        { id: "A2", t: "radio", q: "Berapa usiamu?", req: true, opts: ["17–20 tahun", "21–24 tahun", "25–30 tahun", "31–40 tahun", "Di atas 40 tahun"] },
        {
          id: "A3",
          t: "dropdown",
          q: "Di wilayah mana kamu tinggal?",
          req: true,
          opts: ["Sumatera", "Jawa", "Bali dan Nusa Tenggara", "Kalimantan", "Sulawesi", "Maluku dan Papua", "Luar negeri"],
        },
        {
          id: "A4",
          t: "radio",
          q: "Apa pekerjaan/aktivitas utamamu saat ini?",
          req: true,
          other: true,
          opts: ["Pelajar/mahasiswa", "Karyawan", "Wirausaha/pedagang", "Kreator konten (penuh waktu)", "Freelancer"],
        },
        {
          id: "A5",
          t: "radio",
          q: "Peranmu terkait live streaming YouTube?",
          help: "Jawaban ini menentukan bagian berikutnya yang kamu lihat.",
          req: true,
          opts: [
            { l: "Kreator/streamer yang pernah live di YouTube", go: "B" },
            { l: "Moderator chat untuk channel kreator lain", go: "B" },
            { l: "Manajer/tim/agensi yang mengelola channel live", go: "B" },
            { l: "Penonton live YouTube (bukan kreator)", go: "I" },
            { l: "Saya belum pernah live maupun menonton live YouTube", go: "J" },
          ],
        },
      ],
    },

    // ═════════════════════════ B ═════════════════════════
    {
      id: "B",
      title: "Bagian B. Profil channel dan aktivitas live",
      intro: "Khusus kreator, moderator, dan tim kreator. Jawab untuk channel yang paling aktif kamu kelola.",
      questions: [
        {
          id: "B1",
          t: "checkbox",
          q: "Apa konten utama channel/live-mu?",
          req: true,
          other: true,
          opts: ["Gaming", "Edukasi", "Hiburan/talk show", "Musik", "Jualan/live shopping", "Religi/dakwah", "Olahraga", "Teknologi/gadget", "Lifestyle/kuliner"],
        },
        { id: "B2", t: "radio", q: "Berapa jumlah subscriber channel?", req: true, opts: ["Kurang dari 1 rb", "1 rb–10 rb", "10 rb–100 rb", "100 rb–1 juta", "Lebih dari 1 juta"] },
        { id: "B3", t: "radio", q: "Sudah berapa lama aktif live di YouTube?", req: true, opts: ["Kurang dari 6 bulan", "6–12 bulan", "1–3 tahun", "Lebih dari 3 tahun"] },
        { id: "B4", t: "radio", q: "Seberapa sering live?", req: true, opts: ["Jarang (kurang dari 1x seminggu)", "1–2x seminggu", "3–5x seminggu", "Hampir setiap hari"] },
        { id: "B5", t: "radio", q: "Rata-rata durasi satu kali live?", req: true, opts: ["Kurang dari 1 jam", "1–2 jam", "2–4 jam", "Lebih dari 4 jam"] },
        { id: "B6", t: "radio", q: "Rata-rata jumlah penonton bersamaan (concurrent)?", req: true, opts: ["Kurang dari 20", "20–100", "100–500", "500–2.000", "Lebih dari 2.000"] },
        { id: "B7", t: "radio", q: "Saat live sedang ramai, kira-kira berapa pesan chat per menit?", req: true, opts: ["Kurang dari 5", "5–20", "20–60", "Lebih dari 60"] },
        { id: "B8", t: "radio", q: "Apakah live dipakai untuk menjual atau mempromosikan produk/merek sendiri?", req: true, opts: ["Ya, rutin", "Kadang-kadang", "Tidak"] },
        {
          id: "B9",
          t: "radio",
          q: "Apakah live menghasilkan pendapatan (Super Chat, member, sponsor, penjualan)?",
          req: true,
          opts: ["Ya, sumber penghasilan utama", "Ya, penghasilan tambahan", "Belum", "Tidak ingin dimonetisasi"],
        },
        {
          id: "B10",
          t: "checkbox",
          q: "Siapa yang memoderasi chat saat live?",
          req: true,
          other: true,
          opts: ["Saya sendiri", "Moderator relawan (teman/komunitas)", "Moderator dibayar", "Bot (Nightbot, StreamElements, Moobot, dll.)", "Tidak ada moderator"],
        },
        { id: "B11", t: "radio", q: "Bila ada moderator manusia, berapa orang?", help: "Lewati bila tidak ada.", opts: ["1 orang", "2–3 orang", "4–5 orang", "Lebih dari 5 orang"] },
      ],
    },

    // ═════════════════════════ C ═════════════════════════
    {
      id: "C",
      title: "Bagian C. Pengalaman dengan spam judi online di live chat",
      intro:
        "Spam judol adalah pesan promosi judi online di chat, misalnya “slot gacor”, “maxwin”, “WD cepat”, ajakan chat WhatsApp/Telegram, atau tautan situs judi, sering dengan huruf yang disamarkan (g4c0r, s l o t).",
      questions: [
        { id: "C1", t: "radio", q: "Seberapa sering kamu mengalami spam judol di live chat?", req: true, opts: FREKUENSI },
        {
          id: "C2",
          t: "radio",
          q: "Kapan terakhir kali kamu mengalaminya?",
          req: true,
          opts: ["Minggu ini", "Bulan ini", "1–3 bulan lalu", "Lebih dari 3 bulan lalu", "Belum pernah"],
        },
        {
          id: "C3",
          t: "radio",
          q: "Pada live yang biasa, kira-kira berapa persen pesan chat yang berupa spam?",
          req: true,
          opts: ["Kurang dari 1%", "1–5%", "5–15%", "15–30%", "Lebih dari 30%", "Tidak tahu"],
        },
        {
          id: "C4",
          t: "radio",
          q: "Saat “serangan” (banyak akun bot sekaligus), berapa pesan spam per menit yang tertinggi?",
          req: true,
          opts: ["Belum pernah mengalami serangan", "Kurang dari 5", "5–20", "20–50", "50–100", "Lebih dari 100"],
        },
        {
          id: "C5",
          t: "checkbox",
          q: "Bentuk spam apa saja yang pernah kamu temui?",
          req: true,
          other: true,
          opts: [
            "Kata kunci judol terang-terangan (“slot gacor”, “maxwin”)",
            "Penyamaran huruf/angka (g4c0r, s l o t)",
            "Huruf unik/fancy (ɢᴀᴄᴏʀ, 𝐒𝐋𝐎𝐓)",
            "Tautan atau nama situs judi",
            "Ajakan chat WhatsApp/Telegram",
            "Nama akun berisi promosi judol",
            "Balasan (reply) ke penonton lain",
            "Emoji atau pesan berulang-ulang (flood)",
            "Mencatut nama kreator",
          ],
        },
        {
          id: "C6",
          t: "radio",
          q: "Bentuk spam mana yang paling sulit ditangani?",
          req: true,
          opts: ["Penyamaran huruf/angka", "Huruf unik/fancy", "Tautan/situs yang terus berganti", "Nama akun berisi promosi", "Banjir pesan dari banyak akun sekaligus", "Tidak ada yang sulit"],
        },
        {
          id: "C7",
          t: "grid",
          q: "Seberapa setuju kamu dengan pernyataan berikut tentang dampak spam judol?",
          req: true,
          rows: [
            "Mengganggu fokus saya saat live",
            "Membuat penonton lain tidak nyaman atau pergi",
            "Merusak citra channel",
            "Saya khawatir terkena sanksi YouTube (peringatan/strike/batas live)",
            "Menghabiskan waktu untuk membersihkan chat",
            "Membuat saya stres atau lelah",
            "Membuat sponsor/brand ragu bekerja sama",
          ],
          cols: SETUJU,
        },
        {
          id: "C8",
          t: "checkbox",
          q: "Konsekuensi nyata apa yang pernah kamu alami akibat spam judol?",
          req: true,
          other: true,
          opts: [
            "Terpaksa mematikan chat",
            "Live dibatasi atau diberi peringatan YouTube",
            "Penonton memprotes",
            "Kehilangan penonton/subscriber",
            "Sponsor menegur atau mundur",
            "Tidak pernah mengalami konsekuensi",
          ],
        },
        {
          id: "C9",
          t: "radio",
          q: "Berapa waktu yang kamu atau timmu habiskan per minggu untuk mengelola spam chat?",
          req: true,
          opts: ["Kurang dari 15 menit", "15–60 menit", "1–3 jam", "Lebih dari 3 jam"],
        },
        {
          id: "C10",
          t: "radio",
          q: "Menurutmu, siapa yang paling bertanggung jawab menanggulangi spam judol di live chat?",
          req: true,
          opts: ["Kreator/pemilik channel", "Platform (YouTube)", "Pemerintah/regulator", "Penonton (dengan melaporkan)", "Semua pihak bersama-sama"],
        },
        { id: "C11", t: "paragraph", q: "Ceritakan pengalaman spam judol yang paling mengganggu bagimu (opsional).", help: "Apa yang terjadi, seberapa parah, dan bagaimana kamu menanganinya?" },
      ],
    },

    // ═════════════════════════ D ═════════════════════════
    {
      id: "D",
      title: "Bagian D. Cara penanganan saat ini",
      intro: "Bagian ini menilai seberapa baik cara yang dipakai sekarang.",
      questions: [
        {
          id: "D1",
          t: "checkbox",
          q: "Cara apa yang kamu pakai sekarang untuk menangani spam chat?",
          req: true,
          other: true,
          opts: [
            "Daftar kata terlarang (blocked words) di YouTube Studio",
            "Fitur “tahan pesan yang berpotensi tidak pantas” YouTube",
            "Moderator manusia",
            "Bot chat (Nightbot, StreamElements, Moobot, dll.)",
            "Slow mode",
            "Chat khusus subscriber/member",
            "Mematikan chat",
            "Menghapus/ban manual satu per satu",
            "Melaporkan ke YouTube",
            "Tidak melakukan apa-apa",
          ],
        },
        { id: "D2", t: "scale", q: "Seberapa efektif cara tersebut menahan spam?", scale: [1, 5, "Tidak efektif", "Sangat efektif"] },
        { id: "D3", t: "scale", q: "Seberapa puas kamu dengan cara tersebut secara keseluruhan?", scale: [1, 5, "Sangat tidak puas", "Sangat puas"] },
        {
          id: "D4",
          t: "checkbox",
          q: "Kendala utama dengan cara yang dipakai sekarang?",
          req: true,
          other: true,
          opts: [
            "Spam disamarkan sehingga lolos filter",
            "Harus terus memperbarui daftar kata secara manual",
            "Pesan wajar ikut terhapus (salah hapus)",
            "Moderator kewalahan saat serangan",
            "Sulit mencari moderator",
            "Biaya moderator/tools",
            "Pengaturan rumit",
            "Tidak bisa membedakan konteks (mis. “slot inventory” di game)",
            "Tidak ada laporan/statistik",
            "Tidak ada kendala berarti",
          ],
        },
        {
          id: "D5",
          t: "radio",
          q: "Seberapa cepat spam biasanya terhapus setelah muncul?",
          req: true,
          opts: ["Kurang dari 10 detik", "10–60 detik", "1–5 menit", "Lebih dari 5 menit", "Sering tidak terhapus"],
        },
        {
          id: "D6",
          t: "radio",
          q: "Seberapa sering kamu memperbarui daftar kata terlarang?",
          req: true,
          opts: ["Tidak pernah", "Tiap beberapa bulan", "Sebulan sekali", "Seminggu sekali", "Hampir setiap live"],
        },
        {
          id: "D7",
          t: "radio",
          q: "Berapa pengeluaran bulanan untuk moderasi chat (moderator atau tools berbayar)?",
          req: true,
          opts: ["Rp0", "Kurang dari Rp100.000", "Rp100.000–Rp500.000", "Rp500.000–Rp2.000.000", "Lebih dari Rp2.000.000"],
        },
        {
          id: "D8",
          t: "radio",
          q: "Pernah memakai tools moderasi otomatis berbayar?",
          req: true,
          opts: ["Ya, masih memakai", "Pernah, lalu berhenti", "Belum pernah"],
        },
        { id: "D9", t: "paragraph", q: "Bila pernah berhenti memakai tools berbayar, apa alasannya?", help: "Opsional." },
        {
          id: "D10",
          t: "radio",
          q: "Pernahkah pesan penonton asli ikut terhapus karena salah deteksi?",
          req: true,
          opts: ["Sering", "Kadang-kadang", "Jarang", "Tidak pernah", "Tidak tahu"],
        },
        {
          id: "D11",
          t: "radio",
          q: "Bila moderasi otomatis salah menghapus 1 dari 100 pesan wajar, bagaimana sikapmu?",
          req: true,
          opts: ["Masih bisa diterima", "Bisa diterima bila mudah dibatalkan (undo)", "Tidak bisa diterima"],
        },
      ],
    },

    // ═════════════════════════ E ═════════════════════════
    {
      id: "E",
      title: "Bagian E. Black campaign: serangan terhadap produk/merek",
      intro:
        "Black campaign di sini berarti pesan di chat yang menjelek-jelekkan, menuduh, atau membanding-bandingkan produk/merek/channelmu dengan pesaing (mis. “produk X jelek, jangan beli”, “mending merek Y”). Bila kamu tidak punya produk, jawab berdasarkan channelmu atau pilih opsi yang sesuai.",
      questions: [
        {
          id: "E1",
          t: "radio",
          q: "Pernahkah kamu menemukan pesan seperti itu di live chat-mu?",
          req: true,
          opts: ["Sering", "Kadang-kadang", "Jarang", "Tidak pernah", "Saya tidak punya produk/merek untuk dilindungi"],
        },
        {
          id: "E2",
          t: "checkbox",
          q: "Bentuk serangan yang pernah muncul?",
          other: true,
          opts: [
            "Hinaan langsung (“jelek”, “sampah”)",
            "Tuduhan penipuan/scam",
            "Ajakan “jangan beli/jangan percaya”",
            "Perbandingan dengan merek lain (“mending…”, “lebih bagus…”)",
            "Promosi merek pesaing",
            "Review palsu atau bohong",
            "Isu/hoaks tentang produk",
            "Serangan pribadi kepada kreator",
          ],
        },
        {
          id: "E3",
          t: "checkbox",
          q: "Menurut perkiraanmu, siapa pelakunya?",
          other: true,
          opts: ["Akun baru/anonim dalam jumlah banyak (bot)", "Pesaing/kompetitor", "Penonton yang benar-benar kecewa", "Troll/iseng", "Tidak tahu"],
        },
        {
          id: "E4",
          t: "grid",
          q: "Seberapa setuju kamu dengan pernyataan berikut tentang dampak serangan terhadap merek?",
          rows: [
            "Menurunkan kepercayaan calon pembeli",
            "Menurunkan penjualan saat atau setelah live",
            "Membuatku harus terus-menerus membela/menjelaskan produk",
            "Mengganggu alur live atau jualan",
            "Membuatku ragu berjualan lewat live",
          ],
          cols: SETUJU,
        },
        {
          id: "E5",
          t: "radio",
          q: "Perkiraan penurunan penjualan/engagement yang kamu rasakan akibat serangan semacam itu?",
          help: "Opsional; untuk yang berjualan.",
          opts: ["Tidak ada", "Kurang dari 10%", "10–25%", "25–50%", "Lebih dari 50%", "Tidak tahu"],
        },
        {
          id: "E6",
          t: "checkbox",
          q: "Bagaimana kamu menangani pesan semacam itu sekarang?",
          other: true,
          opts: ["Menghapus manual", "Dibiarkan lalu dijawab/diklarifikasi", "Moderator yang menghapus", "Memblokir pelaku", "Tidak ditangani"],
        },
        {
          id: "E7",
          t: "grid",
          q: "Menurutmu, bagaimana pesan-pesan berikut seharusnya ditangani oleh moderasi otomatis? (“ProdukKu” = produk/merek milik kreator)",
          help: "Tidak ada jawaban benar atau salah. Jawabanmu dipakai untuk menyetel mesin deteksi.",
          req: true,
          rows: CONTOH_PESAN,
          cols: TINDAKAN_PESAN,
        },
        {
          id: "E8",
          t: "grid",
          q: "Seberapa setuju kamu dengan pernyataan berikut?",
          req: true,
          rows: [
            "Kritik jujur dan sopan terhadap produk sebaiknya tidak dihapus",
            "Kreator berhak mengatur isi chat di live-nya sendiri",
            "Menghapus semua komentar negatif dapat merusak kepercayaan penonton",
            "Membandingkan dengan produk lain boleh selama sopan",
            "Penghapusan komentar sebaiknya transparan (penonton tahu ada moderasi)",
          ],
          cols: SETUJU,
        },
        {
          id: "E9",
          t: "checkbox",
          q: "Bila ada fitur perlindungan merek, bagaimana kamu ingin mengaturnya?",
          other: true,
          opts: [
            "Hapus hinaan saja",
            "Hapus perbandingan dengan merek lain",
            "Tandai dulu untuk saya tinjau (tidak langsung dihapus)",
            "Aktif hanya saat saya berjualan",
            "Saya tidak ingin memakai fitur ini",
          ],
        },
        { id: "E10", t: "scale", q: "Seberapa penting fitur perlindungan merek bagimu?", scale: [1, 5, "Tidak penting", "Sangat penting"] },
        { id: "E11", t: "paragraph", q: "Komentar atau pengalaman tambahan tentang black campaign (opsional)." },
      ],
    },

    // ═════════════════════════ F ═════════════════════════
    {
      id: "F",
      title: "Bagian F. Konsep solusi: JagaLive",
      intro:
        "JagaLive adalah bot moderator untuk live chat YouTube. Kreator menambahkan @JagaLiveBot sebagai moderator (tanpa akses untuk mengubah channel). Bot menghapus spam judol otomatis, mengenali penyamaran huruf/angka, menaikkan tindakan bertahap (hapus, timeout, ban), menyimpan log yang bisa di-undo, dan punya perlindungan merek yang menghapus hinaan atau perbandingan terhadap produkmu.",
      questions: [
        { id: "F1", t: "scale", q: "Setelah membaca ringkasan di atas, seberapa jelas konsep JagaLive bagimu?", req: true, scale: [1, 5, "Tidak jelas", "Sangat jelas"] },
        { id: "F2", t: "scale", q: "Seberapa berminat kamu memakai solusi seperti ini?", req: true, scale: [1, 5, "Tidak berminat", "Sangat berminat"] },
        { id: "F3", t: "paragraph", q: "Apa alasan utama kamu berminat atau tidak berminat?" },
        {
          id: "F4",
          t: "grid",
          q: "Seberapa penting masing-masing fitur berikut bagimu?",
          req: true,
          rows: [
            "Hapus spam judol otomatis saat live",
            "Mengenali penyamaran (huruf/angka, spasi, huruf unik)",
            "Tindakan bertahap otomatis: hapus, timeout, ban",
            "Mode simulasi (hanya mencatat, tidak menghapus)",
            "Whitelist kata dan pengguna (mis. “slot inventory”, moderator)",
            "Log moderasi dengan Undo/Unban",
            "Lapor salah deteksi",
            "Perlindungan merek (anti black campaign)",
            "Dashboard statistik per sesi live",
            "Mulai otomatis saat live dimulai",
          ],
          cols: PENTING,
        },
        { id: "F5", t: "paragraph", q: "Fitur lain yang kamu harapkan?" },
        { id: "F6", t: "scale", q: "Seberapa nyaman kamu menambahkan akun bot sebagai moderator di channelmu?", req: true, scale: [1, 5, "Tidak nyaman", "Sangat nyaman"] },
        {
          id: "F7",
          t: "checkbox",
          q: "Kekhawatiran terbesarmu (maksimal 3)?",
          req: true,
          other: true,
          max: 3,
          opts: [
            "Privasi/keamanan channel",
            "Bot salah menghapus pesan wajar",
            "Bot gagal menangkap spam baru",
            "Ketergantungan pada layanan pihak ketiga",
            "Melanggar ketentuan YouTube",
            "Harga",
            "Pengaturan yang rumit",
            "Tidak ada kekhawatiran",
          ],
        },
        {
          id: "F8",
          t: "radio",
          q: "Dari 100 spam judol, minimal berapa yang harus tertangkap agar kamu mau memakai tools ini?",
          req: true,
          opts: ["Minimal 70", "Minimal 80", "Minimal 90", "Minimal 95", "Minimal 99"],
        },
        {
          id: "F9",
          t: "radio",
          q: "Dari 1.000 pesan wajar, maksimal berapa yang boleh salah terhapus?",
          req: true,
          opts: ["0 (tidak boleh sama sekali)", "Maksimal 1", "Maksimal 5", "Maksimal 10", "Maksimal 20 atau lebih"],
        },
        {
          id: "F10",
          t: "radio",
          q: "Untuk pelanggaran pertama seorang pengirim spam, tindakan apa yang kamu inginkan?",
          req: true,
          opts: ["Hapus pesan saja", "Hapus pesan dan timeout", "Langsung ban", "Tandai saja, saya tinjau sendiri"],
        },
        {
          id: "F11",
          t: "radio",
          q: "Apakah kamu akan memakai mode simulasi (hanya mencatat) dulu sebelum mengaktifkan penuh?",
          req: true,
          opts: ["Ya, selalu", "Mungkin", "Tidak"],
        },
        {
          id: "F12",
          t: "radio",
          q: "Siapa yang biasanya memutuskan memasang tools baru untuk channelmu?",
          req: true,
          other: true,
          opts: ["Saya sendiri", "Manajer/agensi", "Tim", "Sponsor/MCN"],
        },
        {
          id: "F13",
          t: "checkbox",
          q: "Dari mana kamu biasanya menemukan tools baru untuk channel?",
          other: true,
          opts: ["YouTube/video tutorial", "Komunitas Discord/Telegram/WhatsApp", "Media sosial (X, Instagram, TikTok)", "Rekomendasi sesama kreator", "Pencarian Google", "Marketplace/ekstensi"],
        },
      ],
    },

    // ═════════════════════════ G ═════════════════════════
    {
      id: "G",
      title: "Bagian G. Penilaian demo JagaLive (opsional)",
      intro:
        "Demo: " + DEMO_URL + "\n\nTugas (±5 menit):\n1. Di beranda tekan “Coba Demo”, lalu masuk sebagai Raka Pratama (Kreator Pro).\n2. Buka Live Monitor, tekan “Mulai Live Simulasi”, amati sekitar 2 menit (spam dan serangan merek akan muncul).\n3. Buka Log Moderasi dan batalkan satu tindakan.\n4. Buka Filter Moderasi, cari kartu Perlindungan merek, coba satu pesan di “Coba pesan”.\n5. Lihat halaman Billing atau harga.",
      questions: [
        {
          id: "G0",
          t: "radio",
          q: "Apakah kamu sudah mencoba demo?",
          req: true,
          opts: ["Sudah, semua tugas", "Sudah, sebagian tugas", { l: "Belum, lewati bagian ini", go: "H" }],
        },
        {
          id: "G1",
          t: "grid",
          q: "Bagaimana hasilmu pada tiap tugas?",
          req: true,
          rows: ["Masuk sebagai Raka dan membuka dashboard", "Memulai Live Simulasi", "Membatalkan satu tindakan di Log Moderasi", "Mencoba pesan di Perlindungan merek", "Melihat halaman Billing/harga"],
          cols: ["Berhasil tanpa bantuan", "Berhasil, tapi kesulitan", "Gagal", "Tidak mencoba"],
        },
        {
          id: "G2",
          t: "radio",
          q: "Dalam 1 menit pertama di halaman utama, seberapa paham kamu apa itu JagaLive?",
          req: true,
          opts: ["Sangat jelas", "Cukup jelas", "Kurang jelas", "Tidak jelas"],
        },
        {
          id: "G3",
          t: "grid",
          q: "Penilaian kegunaan (System Usability Scale)",
          help: "Pilih satu jawaban untuk tiap pernyataan.",
          req: true,
          rows: [
            "1. Saya pikir saya akan sering menggunakan sistem ini.",
            "2. Saya merasa sistem ini terlalu rumit tanpa perlu.",
            "3. Saya merasa sistem ini mudah digunakan.",
            "4. Saya pikir saya akan butuh bantuan orang teknis untuk bisa menggunakan sistem ini.",
            "5. Saya merasa fitur-fitur sistem ini terintegrasi dengan baik.",
            "6. Saya pikir ada terlalu banyak ketidakkonsistenan pada sistem ini.",
            "7. Saya membayangkan kebanyakan orang akan belajar memakai sistem ini dengan sangat cepat.",
            "8. Saya merasa sistem ini sangat merepotkan untuk digunakan.",
            "9. Saya merasa sangat percaya diri menggunakan sistem ini.",
            "10. Saya perlu belajar banyak hal sebelum bisa menggunakan sistem ini.",
          ],
          cols: SETUJU,
        },
        {
          id: "G4",
          t: "grid",
          q: "Seberapa setuju kamu dengan pernyataan berikut tentang demo?",
          req: true,
          rows: [
            "Tampilannya menarik",
            "Bahasa dan teksnya mudah dipahami",
            "Live Simulasi terasa realistis",
            "Alasan penghapusan pesan di log jelas",
            "Dashboard memberi informasi yang berguna",
            "Halaman terasa cepat",
          ],
          cols: SETUJU,
        },
        { id: "G5", t: "paragraph", q: "Apa yang paling kamu sukai dari demo ini?" },
        { id: "G6", t: "paragraph", q: "Apa yang membingungkan atau menyulitkan?" },
        { id: "G7", t: "paragraph", q: "Apakah kamu menemukan error/bug? Ceritakan langkahnya." },
        {
          id: "G8",
          t: "radio",
          q: "Perangkat yang kamu pakai untuk mencoba demo?",
          other: true,
          opts: ["HP Android", "iPhone", "Laptop/PC Windows", "Mac"],
        },
        {
          id: "G9",
          t: "scale",
          q: "Seberapa mungkin kamu merekomendasikan JagaLive kepada sesama kreator?",
          req: true,
          scale: [0, 10, "Sangat tidak mungkin", "Sangat mungkin"],
        },
      ],
    },

    // ═════════════════════════ H ═════════════════════════
    {
      id: "H",
      title: "Bagian H. Harga dan kesediaan membayar",
      intro:
        "Rencana paket (contoh): Free (10 jam live/bulan, 1 channel), Pro Rp99.000/bulan (100 jam, 3 channel, deteksi AI, log 90 hari, analitik), Business Rp349.000/bulan (jam live tanpa batas, 20 channel, log 365 hari). Pembayaran prabayar per periode.",
      questions: [
        {
          id: "H1",
          t: "number",
          q: "Berapa harga PER BULAN (Rp) di mana tools seperti ini terasa TERLALU MURAH sehingga kamu ragu dengan kualitasnya?",
          help: "Isi angka saja, mis. 20000.",
          req: true,
        },
        { id: "H2", t: "number", q: "Berapa harga per bulan (Rp) yang terasa MURAH/BAGUS (kesepakatan yang menguntungkan)?", help: "Isi angka saja.", req: true },
        { id: "H3", t: "number", q: "Berapa harga per bulan (Rp) yang mulai terasa MAHAL, tapi masih kamu pertimbangkan?", help: "Isi angka saja.", req: true },
        { id: "H4", t: "number", q: "Berapa harga per bulan (Rp) yang terasa TERLALU MAHAL sehingga kamu tidak akan membeli?", help: "Isi angka saja.", req: true },
        {
          id: "H5",
          t: "radio",
          q: "Paket mana yang paling cocok untukmu?",
          req: true,
          opts: ["Free", "Pro", "Business", "Saya tidak akan memakai"],
        },
        {
          id: "H6",
          t: "radio",
          q: "Berapa jam live per bulan yang kamu butuhkan?",
          req: true,
          opts: ["Kurang dari 10", "10–30", "30–60", "60–100", "Lebih dari 100"],
        },
        { id: "H7", t: "radio", q: "Berapa channel yang perlu dilindungi?", req: true, opts: ["1", "2–3", "4–10", "Lebih dari 10"] },
        {
          id: "H8",
          t: "radio",
          q: "Model pembayaran yang paling kamu sukai?",
          req: true,
          opts: ["Bulanan", "Tahunan (lebih hemat)", "Per jam live (bayar sesuai pemakaian)", "Sekali bayar", "Gratis dengan batasan/iklan"],
        },
        {
          id: "H9",
          t: "radio",
          q: "Bila ada paket tahunan, diskon minimal berapa agar kamu tertarik?",
          req: true,
          opts: ["Tidak tertarik paket tahunan", "10%", "15–20%", "Lebih dari 20%"],
        },
        {
          id: "H10",
          t: "checkbox",
          q: "Metode pembayaran yang kamu pakai?",
          req: true,
          other: true,
          opts: ["QRIS", "Virtual Account bank", "GoPay", "OVO", "DANA", "ShopeePay", "Kartu kredit/debit", "Pulsa"],
        },
        { id: "H11", t: "scale", q: "Seberapa mungkin kamu berlangganan dalam 3 bulan ke depan?", req: true, scale: [1, 5, "Tidak mungkin", "Sangat mungkin"] },
        {
          id: "H12",
          t: "checkbox",
          q: "Faktor yang paling menentukan keputusan membeli (pilih maksimal 3)?",
          req: true,
          other: true,
          max: 3,
          opts: [
            "Akurasi deteksi",
            "Harga",
            "Kemudahan pengaturan",
            "Reputasi/testimoni",
            "Keamanan akses channel",
            "Dukungan pelanggan berbahasa Indonesia",
            "Fitur perlindungan merek",
            "Uji coba gratis",
            "Rekomendasi kreator lain",
          ],
        },
        { id: "H13", t: "radio", q: "Berapa lama uji coba gratis yang cukup untuk menilai?", req: true, opts: ["3 hari", "7 hari", "14 hari", "30 hari"] },
        {
          id: "H14",
          t: "radio",
          q: "Siapa yang akan membayar tools seperti ini?",
          req: true,
          other: true,
          opts: ["Saya pribadi", "Dari penghasilan channel", "Agensi/MCN", "Sponsor"],
        },
      ],
    },

    // ═════════════════════════ I ═════════════════════════
    {
      id: "I",
      title: "Bagian I. Khusus penonton live YouTube",
      afterPreviousGoTo: "J",
      intro: "Bagian ini hanya untuk penonton (bukan kreator).",
      questions: [
        { id: "I1", t: "radio", q: "Seberapa sering kamu menonton live YouTube?", req: true, opts: ["Setiap hari", "Beberapa kali seminggu", "Beberapa kali sebulan", "Jarang"] },
        {
          id: "I2",
          t: "checkbox",
          q: "Jenis live yang biasa kamu tonton?",
          req: true,
          other: true,
          opts: ["Gaming", "Hiburan/talk show", "Musik", "Edukasi", "Olahraga", "Jualan/live shopping", "Berita"],
        },
        { id: "I3", t: "radio", q: "Seberapa sering kamu melihat spam judol di live chat?", req: true, opts: FREKUENSI },
        { id: "I4", t: "scale", q: "Seberapa mengganggu spam judol bagimu?", req: true, scale: [1, 5, "Tidak mengganggu", "Sangat mengganggu"] },
        {
          id: "I5",
          t: "checkbox",
          q: "Apa dampaknya terhadap caramu menonton?",
          req: true,
          other: true,
          opts: [
            "Berhenti/keluar dari live",
            "Menutup atau menyembunyikan chat",
            "Kepercayaanku pada channel itu menurun",
            "Pernah tergoda mengeklik tautannya",
            "Melaporkan ke YouTube",
            "Tidak berdampak",
          ],
        },
        {
          id: "I6",
          t: "radio",
          q: "Pernahkah kamu mengeklik tautan/bergabung ke grup dari spam judol? (jawaban anonim)",
          req: true,
          opts: ["Ya, pernah", "Hampir, tapi tidak jadi", "Tidak pernah", "Lebih baik tidak menjawab"],
        },
        {
          id: "I7",
          t: "radio",
          q: "Bila chat sebuah channel penuh judol, kesanmu pada kreatornya?",
          req: true,
          opts: ["Terkesan membiarkan", "Terkesan tidak peduli", "Wajar karena ulah bot", "Netral"],
        },
        { id: "I8", t: "scale", q: "Seberapa setuju spam judol dihapus otomatis oleh kreator?", req: true, scale: [1, 5, "Tidak setuju", "Sangat setuju"] },
        {
          id: "I9",
          t: "checkbox",
          q: "Kekhawatiranmu terhadap penghapusan otomatis?",
          other: true,
          opts: ["Komentar wajar ikut terhapus (sensor)", "Komentar kritik ikut dihapus", "Tidak tahu alasan penghapusan", "Tidak ada kekhawatiran"],
        },
        {
          id: "I10",
          t: "radio",
          q: "Bila kreator menghapus komentar yang menjelekkan produknya, bagaimana pandanganmu?",
          req: true,
          opts: [
            "Wajar bila hinaan atau tuduhan tanpa dasar",
            "Wajar hanya untuk hinaan, bukan kritik jujur",
            "Tidak wajar, mengurangi kejujuran",
            "Tergantung konteks",
          ],
        },
        { id: "I11", t: "scale", q: "Seberapa penting transparansi (mis. keterangan “pesan dihapus moderator”) bagimu?", req: true, scale: [1, 5, "Tidak penting", "Sangat penting"] },
        {
          id: "I12",
          t: "grid",
          q: "Menurutmu, bagaimana pesan-pesan berikut seharusnya ditangani? (“ProdukKu” = produk/merek milik kreator)",
          req: true,
          rows: CONTOH_PESAN,
          cols: TINDAKAN_PESAN,
        },
      ],
    },

    // ═════════════════════════ J ═════════════════════════
    {
      id: "J",
      title: "Bagian J. Penutup",
      intro: "Hampir selesai. Bagian ini untuk semua responden.",
      questions: [
        { id: "J1", t: "paragraph", q: "Saran atau masukan umum untuk penelitian ini atau untuk JagaLive?" },
        {
          id: "J2",
          t: "radio",
          q: "Bersediakah kamu dihubungi untuk tindak lanjut?",
          req: true,
          opts: ["Ya, wawancara singkat (10–15 menit)", "Ya, hanya untuk mencoba produk", "Tidak"],
        },
        { id: "J3", t: "text", q: "Kontak (email/WhatsApp/Instagram) bila bersedia dihubungi", help: "Opsional. Hanya dipakai untuk menghubungimu terkait penelitian ini." },
        {
          id: "J4",
          t: "radio",
          q: "Dari mana kamu mengetahui survei ini?",
          other: true,
          opts: ["Teman", "Grup WhatsApp/Telegram", "Media sosial", "Dosen/kampus"],
        },
      ],
    },
  ],
};

// ───────────────────────────── Pembangun formulir (Google Apps Script) ─────────────────────────────

/** Jalankan fungsi ini. Membuat formulir baru lengkap dengan spreadsheet jawabannya. */
function buatFormulir() {
  const form = FormApp.create(SURVEY.title);
  form
    .setDescription(SURVEY.description)
    .setConfirmationMessage(SURVEY.confirmation)
    .setProgressBar(true)
    .setShowLinkToRespondAgain(false)
    .setAllowResponseEdits(false)
    .setCollectEmail(false);

  const pages = {}; // id bagian -> PageBreakItem (target lompatan)
  const deferred = []; // pengaturan lompatan; dijalankan setelah semua halaman ada

  SURVEY.sections.forEach((section, index) => {
    if (index === 0) {
      form.addSectionHeaderItem().setTitle(section.title).setHelpText(section.intro || "");
    } else {
      const page = form.addPageBreakItem().setTitle(section.title);
      if (section.intro) page.setHelpText(section.intro);
      pages[section.id] = page;
    }
    section.questions.forEach((question) => tambahPertanyaan(form, question, deferred));
  });

  deferred.forEach((apply) => apply(pages));

  // "Setelah halaman sebelum bagian ini, lompat ke ...": dipakai agar kreator melewati bagian penonton.
  SURVEY.sections.forEach((section) => {
    if (section.afterPreviousGoTo) pages[section.id].setGoToPage(pages[section.afterPreviousGoTo]);
  });

  try {
    const sheet = SpreadsheetApp.create(SURVEY.title + " (Jawaban)");
    form.setDestination(FormApp.DestinationType.SPREADSHEET, sheet.getId());
    Logger.log("Spreadsheet jawaban: " + sheet.getUrl());
  } catch (error) {
    Logger.log("Spreadsheet jawaban tidak dibuat: " + error);
  }
  Logger.log("Tautan EDIT     : " + form.getEditUrl());
  Logger.log("Tautan RESPONDEN: " + form.getPublishedUrl());
  Logger.log("Jumlah pertanyaan: " + jumlahPertanyaan());
}

function jumlahPertanyaan() {
  return SURVEY.sections.reduce((total, section) => total + section.questions.length, 0);
}

function labelOpsi(opt) {
  return typeof opt === "string" ? opt : opt.l;
}

function tambahPertanyaan(form, q, deferred) {
  const required = !!q.req;
  let item;
  switch (q.t) {
    case "radio": {
      item = form.addMultipleChoiceItem();
      item.setChoices(q.opts.map((opt) => item.createChoice(labelOpsi(opt))));
      if (q.other) item.showOtherOption(true);
      if (q.opts.some((opt) => typeof opt !== "string" && opt.go)) {
        deferred.push((pages) =>
          item.setChoices(q.opts.map((opt) => (typeof opt !== "string" && opt.go ? item.createChoice(opt.l, pages[opt.go]) : item.createChoice(labelOpsi(opt))))),
        );
      }
      break;
    }
    case "checkbox": {
      item = form.addCheckboxItem();
      item.setChoices(q.opts.map((opt) => item.createChoice(labelOpsi(opt))));
      if (q.other) item.showOtherOption(true);
      if (q.max) {
        item.setValidation(
          FormApp.createCheckboxValidation().setHelpText("Pilih maksimal " + q.max + " jawaban.").requireSelectAtMost(q.max).build(),
        );
      }
      break;
    }
    case "dropdown": {
      item = form.addListItem();
      item.setChoices(q.opts.map((opt) => item.createChoice(labelOpsi(opt))));
      break;
    }
    case "scale": {
      item = form.addScaleItem().setBounds(q.scale[0], q.scale[1]).setLabels(q.scale[2], q.scale[3]);
      break;
    }
    case "grid": {
      item = form.addGridItem().setRows(q.rows).setColumns(q.cols);
      break;
    }
    case "checkgrid": {
      item = form.addCheckboxGridItem().setRows(q.rows).setColumns(q.cols);
      break;
    }
    case "number": {
      item = form.addTextItem();
      item.setValidation(
        FormApp.createTextValidation().setHelpText("Isi angka saja (Rp), tanpa titik atau huruf.").requireNumberBetween(0, 100000000).build(),
      );
      break;
    }
    case "paragraph": {
      item = form.addParagraphTextItem();
      break;
    }
    default: {
      item = form.addTextItem();
    }
  }
  item.setTitle(q.q).setRequired(required);
  if (q.help) item.setHelpText(q.help);
}
