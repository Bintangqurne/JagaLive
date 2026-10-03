import { BOT_HANDLE, PRODUCT_NAME } from "@jagalive/shared";

export const KEY_PROMISE = "Kami tidak pernah meminta akses untuk mengubah channel kamu.";

export const PROBLEM_STATS = [
  {
    value: 359,
    prefix: "Rp",
    suffix: " T",
    label: "perputaran dana judi online di Indonesia sepanjang 2024",
    source: { name: "PPATK via GoodStats", href: "https://goodstats.id/article/ppatk-catat-perputaran-dana-judol-hingga-rp359-triliun-XJtob" },
  },
  {
    value: 52,
    prefix: "",
    suffix: "%",
    label: "spam judol menyasar akun kreator daerah, yang moderasinya relatif lebih longgar",
    source: { name: "Komdigi via IDX Channel", href: "https://www.idxchannel.com/news/komdigi-sebut-influencer-daerah-jadi-sasaran-utama-spam-judi-online" },
  },
  {
    value: 3.45,
    prefix: "",
    suffix: " juta",
    label: "situs judol sudah diblokir Komdigi sejak Oktober 2024, tetapi tautan barunya terus bermunculan di kolom chat",
    decimals: 2,
    source: { name: "Bisnis.com", href: "https://teknologi.bisnis.com/read/20260518/101/1974466/komdigi-blokir-345-juta-situs-judol-sejak-oktober-2024" },
  },
] as const;

export const STEPS = [
  {
    title: "Login",
    description: "Masuk dengan Google (akses baca saja) lalu pilih channelmu. Kepemilikan channel terverifikasi otomatis.",
  },
  {
    title: "Tambah bot moderator",
    description: `Jadikan ${BOT_HANDLE} moderator channelmu di YouTube Studio. Cukup satu menit, lengkap dengan panduan bergambar.`,
  },
  {
    title: "Atur filter",
    description: "Pilih sensitivitas, aksi otomatis, serta daftar kata yang dilarang atau dikecualikan.",
  },
  {
    title: "Live dengan tenang",
    description: `Begitu kamu mulai live, ${PRODUCT_NAME} memantau chat dan menghapus spam judol saat itu juga.`,
  },
] as const;

export const FEATURES = [
  {
    icon: "scan",
    title: "Tahan akal-akalan penyamaran",
    description: "Menangkap “g4c0r”, “s.l.o.t”, huruf fancy, huruf berulang, sampai tautan yang disamarkan seperti “situs [dot] com”.",
  },
  {
    icon: "stairs",
    title: "Eskalasi otomatis",
    description: "Pelanggaran pertama dihapus, kedua di-timeout, ketiga di-ban. Aturannya bisa kamu ubah sendiri.",
  },
  {
    icon: "shield",
    title: "Minim salah hapus",
    description: "Whitelist kata dan user, sehingga “slot inventory” di game-mu aman. Ada tombol Undo dan lapor salah deteksi.",
  },
  {
    icon: "flask",
    title: "Mode simulasi",
    description: "Uji filter tanpa menindak siapa pun. JagaLive hanya mencatat apa yang akan dihapus.",
  },
  {
    icon: "chart",
    title: "Log dan statistik per sesi",
    description: "Lihat spam per menit, pola terbanyak, dan siapa saja yang di-ban di setiap live.",
  },
  {
    icon: "globe",
    title: "Reputasi lintas channel",
    description: "Akun yang sudah ketahuan menyebar judol di channel lain langsung dikenali di channelmu.",
  },
] as const;

export const FAQ = [
  {
    q: "Apakah akun YouTube saya aman?",
    a: `${KEY_PROMISE} Saat login, kami hanya meminta izin baca saja untuk membuktikan kepemilikan channel dan mendeteksi saat kamu live. Penghapusan pesan dilakukan oleh akun bot ${BOT_HANDLE} yang kamu tunjuk sendiri sebagai moderator, dan bisa kamu cabut kapan saja dari YouTube Studio.`,
  },
  {
    q: "Bagaimana kalau pesan penonton biasa ikut terhapus?",
    a: "Ada tiga lapisan pengaman: whitelist kata (mis. “slot inventory”), whitelist user (moderator dan member setia), serta tombol Undo di log. Kamu juga bisa melaporkan salah deteksi supaya pola kami diperbaiki. Mode simulasi memungkinkan kamu menguji filter tanpa menghapus apa pun.",
  },
  {
    q: "Apakah ini sesuai dengan aturan YouTube?",
    a: "JagaLive memakai fitur moderator bawaan YouTube dan YouTube API resmi. Bot hanya bertindak sebagai moderator yang kamu tunjuk dan hanya bekerja pada live chat saat kamu sedang live.",
  },
  {
    q: "Apakah komentar video biasa atau Shorts juga dimoderasi?",
    a: "Tidak. Layanan ini hanya aktif saat livestream. Semua log, statistik, dan kuota dikelompokkan per sesi live.",
  },
  {
    q: "Bagaimana kuota jam live dihitung?",
    a: "Kuota hanya berkurang selama JagaLive memantau live chatmu. Paket Free memberi 10 jam per bulan, Pro 100 jam, dan Business tanpa batas. Jika kuota habis di tengah live, moderasi berhenti dan kamu mendapat pemberitahuan.",
  },
  {
    q: "Pesan penonton apa saja yang disimpan?",
    a: "Hanya pesan yang ditindak (hapus, timeout, ban) atau ditandai, lengkap dengan alasan deteksinya. Log disimpan sesuai masa retensi paketmu: 7 hari untuk Free, 90 hari untuk Pro, dan 365 hari untuk Business.",
  },
  {
    q: "Berapa lama setup-nya?",
    a: "Sekitar lima menit: login, pilih channel, tambahkan bot sebagai moderator, lalu atur filter. Setelah itu JagaLive aktif otomatis setiap kamu live.",
  },
] as const;
