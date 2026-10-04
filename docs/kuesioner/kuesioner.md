# Survei: Spam Judi Online & Serangan terhadap Merek di Live Chat YouTube

Kuesioner untuk menilai masalah spam judi online dan black campaign di live chat YouTube, sekaligus menilai konsep dan demo **JagaLive**.

## Ringkasan

- **Jumlah pertanyaan:** 102 (per bagian: A (5), B (11), C (11), D (11), E (11), F (13), G (10), H (14), I (12), J (4)). Satu kisi dihitung satu pertanyaan, jadi jumlah butir jawabannya lebih banyak.
- **Waktu pengisian:** kreator ±15 menit (+5 menit bila mencoba demo di bagian G), penonton ±5 menit.
- **Percabangan:** pertanyaan A5 mengarahkan responden. Kreator/moderator/manajer mengisi B–H lalu J. Penonton mengisi I lalu J. Yang belum pernah menonton live langsung ke J. Yang belum mencoba demo di G0 melewati G.
- **Responden sasaran:** kreator/streamer YouTube, moderator, dan tim kreator (utama), plus penonton live (pembanding). Saran minimal 30 kreator dan 30 penonton agar angkanya cukup stabil untuk dilaporkan; tulis jumlah dan cara pengambilan sampel di laporan.

## Tujuan dan hipotesis riset

Kriteria di kolom terakhir hanya contoh; sesuaikan dengan kebutuhan laporanmu.

| Kode | Hipotesis | Pertanyaan yang menjawab | Contoh kriteria |
|---|---|---|---|
| Hip-1 | Spam judol sering terjadi dan berdampak nyata pada kreator live | C1–C11 | ≥ 60% kreator mengalaminya sedikitnya sebulan sekali; rata-rata dampak (C7) ≥ 3,5 dari 5 |
| Hip-2 | Cara penanganan saat ini belum memadai | D1–D11 | Efektivitas (D2) dan kepuasan (D3) rata-rata ≤ 3; kendala terbanyak adalah penyamaran dan pembaruan manual |
| Hip-3 | Black campaign nyata pada kreator yang berjualan | E1–E6, B8 | ≥ 30% yang berjualan pernah mengalaminya; mayoritas setuju ada dampak ke kepercayaan pembeli (E4) |
| Hip-4 | Batas antara kritik dan serangan perlu dikalibrasi, dan transparansi penting | E7–E10, I10–I12 | Pesan hinaan/tuduhan dipilih “Hapus” oleh mayoritas; kritik sopan dipilih “Biarkan/Tandai” |
| Hip-5 | Konsep JagaLive diminati dan dipercaya | F1–F13 | ≥ 50% memberi skor minat (F2) 4–5; kenyamanan memberi akses bot (F6) rata-rata ≥ 3,5 |
| Hip-6 | Demo mudah dipakai | G1–G9 | Skor SUS rata-rata ≥ 68; NPS > 0 |
| Hip-7 | Harga paket dapat diterima | H1–H14 | Rentang harga yang dapat diterima (Van Westendorp) mencakup Rp99.000; ≥ 30% memilih paket berbayar (H5) |

## Panduan analisis

- **System Usability Scale (G3):** ubah jawaban 1–5 menjadi skor 0–4. Butir ganjil (1,3,5,7,9): jawaban − 1. Butir genap (2,4,6,8,10): 5 − jawaban. Jumlahkan lalu kalikan 2,5 (hasil 0–100). Rata-rata 68 dianggap cukup; di atas 80 sangat baik.
- **NPS (G9):** persentase penjawab 9–10 (promotor) dikurangi persentase penjawab 0–6 (detraktor).
- **Rentang harga (H1–H4, Van Westendorp):** gambar empat kurva kumulatif. Titik potong “terlalu murah × mahal” dan “murah × terlalu mahal” membatasi rentang harga yang dapat diterima; titik potong “terlalu murah × terlalu mahal” adalah harga optimal.
- **Kalibrasi mesin (E7 dan I12):** hitung persentase “Hapus / Tandai / Biarkan” per pesan. Pesan dengan jawaban terbelah (tidak ada yang > 60%) adalah kasus abu-abu; pertimbangkan membuatnya “tandai untuk ditinjau” alih-alih menghapus otomatis. Bandingkan jawaban kreator dengan penonton.
- **Ambang kualitas (F8, F9, D11):** tentukan akurasi minimal dan salah-hapus maksimal yang disebut mayoritas, lalu bandingkan dengan hasil uji mesin (lihat laporan uji di README).
- **Pemisahan segmen:** bandingkan hasil menurut ukuran channel (B2/B6) dan apakah berjualan (B8). Kreator berjualan seharusnya lebih peduli pada perlindungan merek (E10).

## Etika dan privasi

- Responden menyetujui partisipasi dan batas usia di pertanyaan A1. Jawaban anonim; kontak (J3) opsional dan terpisah dari jawaban lain saat dilaporkan.
- Pertanyaan I6 (pernah mengeklik tautan judol) sensitif, sehingga disediakan opsi “Lebih baik tidak menjawab”. Jangan melaporkan jawaban perorangan.
- Laporkan juga keterbatasan: sampel nonprobabilitas, bias penjawab (yang tertarik topik lebih mungkin mengisi), dan jawaban yang dilaporkan sendiri.

## Cara membuat Google Form dari file ini

1. Buka <https://script.google.com> lalu buat proyek baru.
2. Tempel seluruh isi `docs/kuesioner/survey.gs`, lalu ganti `DEMO_URL` dengan alamat demo JagaLive.
3. Pilih fungsi `buatFormulir`, tekan **Jalankan**, izinkan akses. Tautan formulir dan spreadsheet jawaban muncul di log.
4. Buka formulir, tekan **Pratinjau**, dan uji dua alur: pilih “Kreator…” lalu “Penonton…” di A5.
5. Bila ingin mengubah pertanyaan, edit objek `SURVEY` di `survey.gs`, jalankan ulang (dibuat formulir baru), dan jalankan `node docs/kuesioner/generate-md.mjs` agar dokumen ini ikut diperbarui.

**Versi ringkas** (±7 menit) bila waktu responden terbatas: A, C1–C8, D1–D4, E1, E7, F1–F2, F6, H5, J. Di formulir, hapus pertanyaan lain atau jadikan tidak wajib.

---

# Daftar pertanyaan

> **Judul formulir:** Survei: Spam Judi Online & Serangan terhadap Merek di Live Chat YouTube
>
> Halo! Kami sedang meneliti masalah spam judi online (judol) dan serangan terhadap produk/merek (black campaign) di live chat YouTube, serta menilai sebuah solusi bernama JagaLive.
> 
> • Untuk siapa: kreator/streamer, moderator, tim kreator, dan penonton live YouTube.
> • Waktu: ±15 menit untuk kreator (+5 menit bila mencoba demo), ±5 menit untuk penonton.
> • Privasi: jawaban anonim dan hanya dipakai untuk tugas mata kuliah. Kontak hanya diisi bila kamu bersedia dihubungi.
> • Tidak ada jawaban benar atau salah; jawab sesuai pengalamanmu.
> 
> Terima kasih sudah membantu!

## Bagian A. Persetujuan dan profil responden

> Bagian ini untuk semua responden.

| No | Pertanyaan | Jenis | Wajib | Jawaban |
|---|---|---|---|---|
| A1 | Persetujuan partisipasi<br><sub>Centang untuk melanjutkan.</sub> | Kotak centang | Ya | Saya bersedia berpartisipasi, memahami bahwa jawaban saya dipakai hanya untuk tugas mata kuliah, dan saya berusia minimal 17 tahun (atau memiliki izin orang tua/wali). |
| A2 | Berapa usiamu? | Pilihan ganda | Ya | 17–20 tahun<br>21–24 tahun<br>25–30 tahun<br>31–40 tahun<br>Di atas 40 tahun |
| A3 | Di wilayah mana kamu tinggal? | Dropdown | Ya | Sumatera<br>Jawa<br>Bali dan Nusa Tenggara<br>Kalimantan<br>Sulawesi<br>Maluku dan Papua<br>Luar negeri |
| A4 | Apa pekerjaan/aktivitas utamamu saat ini? | Pilihan ganda | Ya | Pelajar/mahasiswa<br>Karyawan<br>Wirausaha/pedagang<br>Kreator konten (penuh waktu)<br>Freelancer<br>Lainnya: … |
| A5 | Peranmu terkait live streaming YouTube?<br><sub>Jawaban ini menentukan bagian berikutnya yang kamu lihat.</sub> | Pilihan ganda | Ya | Kreator/streamer yang pernah live di YouTube → lompat ke Bagian B<br>Moderator chat untuk channel kreator lain → lompat ke Bagian B<br>Manajer/tim/agensi yang mengelola channel live → lompat ke Bagian B<br>Penonton live YouTube (bukan kreator) → lompat ke Bagian I<br>Saya belum pernah live maupun menonton live YouTube → lompat ke Bagian J |

## Bagian B. Profil channel dan aktivitas live

> Khusus kreator, moderator, dan tim kreator. Jawab untuk channel yang paling aktif kamu kelola.

| No | Pertanyaan | Jenis | Wajib | Jawaban |
|---|---|---|---|---|
| B1 | Apa konten utama channel/live-mu? | Kotak centang | Ya | Gaming<br>Edukasi<br>Hiburan/talk show<br>Musik<br>Jualan/live shopping<br>Religi/dakwah<br>Olahraga<br>Teknologi/gadget<br>Lifestyle/kuliner<br>Lainnya: … |
| B2 | Berapa jumlah subscriber channel? | Pilihan ganda | Ya | Kurang dari 1 rb<br>1 rb–10 rb<br>10 rb–100 rb<br>100 rb–1 juta<br>Lebih dari 1 juta |
| B3 | Sudah berapa lama aktif live di YouTube? | Pilihan ganda | Ya | Kurang dari 6 bulan<br>6–12 bulan<br>1–3 tahun<br>Lebih dari 3 tahun |
| B4 | Seberapa sering live? | Pilihan ganda | Ya | Jarang (kurang dari 1x seminggu)<br>1–2x seminggu<br>3–5x seminggu<br>Hampir setiap hari |
| B5 | Rata-rata durasi satu kali live? | Pilihan ganda | Ya | Kurang dari 1 jam<br>1–2 jam<br>2–4 jam<br>Lebih dari 4 jam |
| B6 | Rata-rata jumlah penonton bersamaan (concurrent)? | Pilihan ganda | Ya | Kurang dari 20<br>20–100<br>100–500<br>500–2.000<br>Lebih dari 2.000 |
| B7 | Saat live sedang ramai, kira-kira berapa pesan chat per menit? | Pilihan ganda | Ya | Kurang dari 5<br>5–20<br>20–60<br>Lebih dari 60 |
| B8 | Apakah live dipakai untuk menjual atau mempromosikan produk/merek sendiri? | Pilihan ganda | Ya | Ya, rutin<br>Kadang-kadang<br>Tidak |
| B9 | Apakah live menghasilkan pendapatan (Super Chat, member, sponsor, penjualan)? | Pilihan ganda | Ya | Ya, sumber penghasilan utama<br>Ya, penghasilan tambahan<br>Belum<br>Tidak ingin dimonetisasi |
| B10 | Siapa yang memoderasi chat saat live? | Kotak centang | Ya | Saya sendiri<br>Moderator relawan (teman/komunitas)<br>Moderator dibayar<br>Bot (Nightbot, StreamElements, Moobot, dll.)<br>Tidak ada moderator<br>Lainnya: … |
| B11 | Bila ada moderator manusia, berapa orang?<br><sub>Lewati bila tidak ada.</sub> | Pilihan ganda | Tidak | 1 orang<br>2–3 orang<br>4–5 orang<br>Lebih dari 5 orang |

## Bagian C. Pengalaman dengan spam judi online di live chat

> Spam judol adalah pesan promosi judi online di chat, misalnya “slot gacor”, “maxwin”, “WD cepat”, ajakan chat WhatsApp/Telegram, atau tautan situs judi, sering dengan huruf yang disamarkan (g4c0r, s l o t).

| No | Pertanyaan | Jenis | Wajib | Jawaban |
|---|---|---|---|---|
| C1 | Seberapa sering kamu mengalami spam judol di live chat? | Pilihan ganda | Ya | Tidak pernah<br>Pernah 1–2 kali<br>Sebulan sekali<br>Beberapa kali sebulan<br>Hampir setiap live |
| C2 | Kapan terakhir kali kamu mengalaminya? | Pilihan ganda | Ya | Minggu ini<br>Bulan ini<br>1–3 bulan lalu<br>Lebih dari 3 bulan lalu<br>Belum pernah |
| C3 | Pada live yang biasa, kira-kira berapa persen pesan chat yang berupa spam? | Pilihan ganda | Ya | Kurang dari 1%<br>1–5%<br>5–15%<br>15–30%<br>Lebih dari 30%<br>Tidak tahu |
| C4 | Saat “serangan” (banyak akun bot sekaligus), berapa pesan spam per menit yang tertinggi? | Pilihan ganda | Ya | Belum pernah mengalami serangan<br>Kurang dari 5<br>5–20<br>20–50<br>50–100<br>Lebih dari 100 |
| C5 | Bentuk spam apa saja yang pernah kamu temui? | Kotak centang | Ya | Kata kunci judol terang-terangan (“slot gacor”, “maxwin”)<br>Penyamaran huruf/angka (g4c0r, s l o t)<br>Huruf unik/fancy (ɢᴀᴄᴏʀ, 𝐒𝐋𝐎𝐓)<br>Tautan atau nama situs judi<br>Ajakan chat WhatsApp/Telegram<br>Nama akun berisi promosi judol<br>Balasan (reply) ke penonton lain<br>Emoji atau pesan berulang-ulang (flood)<br>Mencatut nama kreator<br>Lainnya: … |
| C6 | Bentuk spam mana yang paling sulit ditangani? | Pilihan ganda | Ya | Penyamaran huruf/angka<br>Huruf unik/fancy<br>Tautan/situs yang terus berganti<br>Nama akun berisi promosi<br>Banjir pesan dari banyak akun sekaligus<br>Tidak ada yang sulit |
| C7 | Seberapa setuju kamu dengan pernyataan berikut tentang dampak spam judol? | Kisi (pilih 1 per baris) | Ya | Baris: (1) Mengganggu fokus saya saat live; (2) Membuat penonton lain tidak nyaman atau pergi; (3) Merusak citra channel; (4) Saya khawatir terkena sanksi YouTube (peringatan/strike/batas live); (5) Menghabiskan waktu untuk membersihkan chat; (6) Membuat saya stres atau lelah; (7) Membuat sponsor/brand ragu bekerja sama<br>Kolom: Sangat tidak setuju / Tidak setuju / Netral / Setuju / Sangat setuju |
| C8 | Konsekuensi nyata apa yang pernah kamu alami akibat spam judol? | Kotak centang | Ya | Terpaksa mematikan chat<br>Live dibatasi atau diberi peringatan YouTube<br>Penonton memprotes<br>Kehilangan penonton/subscriber<br>Sponsor menegur atau mundur<br>Tidak pernah mengalami konsekuensi<br>Lainnya: … |
| C9 | Berapa waktu yang kamu atau timmu habiskan per minggu untuk mengelola spam chat? | Pilihan ganda | Ya | Kurang dari 15 menit<br>15–60 menit<br>1–3 jam<br>Lebih dari 3 jam |
| C10 | Menurutmu, siapa yang paling bertanggung jawab menanggulangi spam judol di live chat? | Pilihan ganda | Ya | Kreator/pemilik channel<br>Platform (YouTube)<br>Pemerintah/regulator<br>Penonton (dengan melaporkan)<br>Semua pihak bersama-sama |
| C11 | Ceritakan pengalaman spam judol yang paling mengganggu bagimu (opsional).<br><sub>Apa yang terjadi, seberapa parah, dan bagaimana kamu menanganinya?</sub> | Paragraf | Tidak | (isian bebas) |

## Bagian D. Cara penanganan saat ini

> Bagian ini menilai seberapa baik cara yang dipakai sekarang.

| No | Pertanyaan | Jenis | Wajib | Jawaban |
|---|---|---|---|---|
| D1 | Cara apa yang kamu pakai sekarang untuk menangani spam chat? | Kotak centang | Ya | Daftar kata terlarang (blocked words) di YouTube Studio<br>Fitur “tahan pesan yang berpotensi tidak pantas” YouTube<br>Moderator manusia<br>Bot chat (Nightbot, StreamElements, Moobot, dll.)<br>Slow mode<br>Chat khusus subscriber/member<br>Mematikan chat<br>Menghapus/ban manual satu per satu<br>Melaporkan ke YouTube<br>Tidak melakukan apa-apa<br>Lainnya: … |
| D2 | Seberapa efektif cara tersebut menahan spam? | Skala | Tidak | 1 = Tidak efektif … 5 = Sangat efektif |
| D3 | Seberapa puas kamu dengan cara tersebut secara keseluruhan? | Skala | Tidak | 1 = Sangat tidak puas … 5 = Sangat puas |
| D4 | Kendala utama dengan cara yang dipakai sekarang? | Kotak centang | Ya | Spam disamarkan sehingga lolos filter<br>Harus terus memperbarui daftar kata secara manual<br>Pesan wajar ikut terhapus (salah hapus)<br>Moderator kewalahan saat serangan<br>Sulit mencari moderator<br>Biaya moderator/tools<br>Pengaturan rumit<br>Tidak bisa membedakan konteks (mis. “slot inventory” di game)<br>Tidak ada laporan/statistik<br>Tidak ada kendala berarti<br>Lainnya: … |
| D5 | Seberapa cepat spam biasanya terhapus setelah muncul? | Pilihan ganda | Ya | Kurang dari 10 detik<br>10–60 detik<br>1–5 menit<br>Lebih dari 5 menit<br>Sering tidak terhapus |
| D6 | Seberapa sering kamu memperbarui daftar kata terlarang? | Pilihan ganda | Ya | Tidak pernah<br>Tiap beberapa bulan<br>Sebulan sekali<br>Seminggu sekali<br>Hampir setiap live |
| D7 | Berapa pengeluaran bulanan untuk moderasi chat (moderator atau tools berbayar)? | Pilihan ganda | Ya | Rp0<br>Kurang dari Rp100.000<br>Rp100.000–Rp500.000<br>Rp500.000–Rp2.000.000<br>Lebih dari Rp2.000.000 |
| D8 | Pernah memakai tools moderasi otomatis berbayar? | Pilihan ganda | Ya | Ya, masih memakai<br>Pernah, lalu berhenti<br>Belum pernah |
| D9 | Bila pernah berhenti memakai tools berbayar, apa alasannya?<br><sub>Opsional.</sub> | Paragraf | Tidak | (isian bebas) |
| D10 | Pernahkah pesan penonton asli ikut terhapus karena salah deteksi? | Pilihan ganda | Ya | Sering<br>Kadang-kadang<br>Jarang<br>Tidak pernah<br>Tidak tahu |
| D11 | Bila moderasi otomatis salah menghapus 1 dari 100 pesan wajar, bagaimana sikapmu? | Pilihan ganda | Ya | Masih bisa diterima<br>Bisa diterima bila mudah dibatalkan (undo)<br>Tidak bisa diterima |

## Bagian E. Black campaign: serangan terhadap produk/merek

> Black campaign di sini berarti pesan di chat yang menjelek-jelekkan, menuduh, atau membanding-bandingkan produk/merek/channelmu dengan pesaing (mis. “produk X jelek, jangan beli”, “mending merek Y”). Bila kamu tidak punya produk, jawab berdasarkan channelmu atau pilih opsi yang sesuai.

| No | Pertanyaan | Jenis | Wajib | Jawaban |
|---|---|---|---|---|
| E1 | Pernahkah kamu menemukan pesan seperti itu di live chat-mu? | Pilihan ganda | Ya | Sering<br>Kadang-kadang<br>Jarang<br>Tidak pernah<br>Saya tidak punya produk/merek untuk dilindungi |
| E2 | Bentuk serangan yang pernah muncul? | Kotak centang | Tidak | Hinaan langsung (“jelek”, “sampah”)<br>Tuduhan penipuan/scam<br>Ajakan “jangan beli/jangan percaya”<br>Perbandingan dengan merek lain (“mending…”, “lebih bagus…”)<br>Promosi merek pesaing<br>Review palsu atau bohong<br>Isu/hoaks tentang produk<br>Serangan pribadi kepada kreator<br>Lainnya: … |
| E3 | Menurut perkiraanmu, siapa pelakunya? | Kotak centang | Tidak | Akun baru/anonim dalam jumlah banyak (bot)<br>Pesaing/kompetitor<br>Penonton yang benar-benar kecewa<br>Troll/iseng<br>Tidak tahu<br>Lainnya: … |
| E4 | Seberapa setuju kamu dengan pernyataan berikut tentang dampak serangan terhadap merek? | Kisi (pilih 1 per baris) | Tidak | Baris: (1) Menurunkan kepercayaan calon pembeli; (2) Menurunkan penjualan saat atau setelah live; (3) Membuatku harus terus-menerus membela/menjelaskan produk; (4) Mengganggu alur live atau jualan; (5) Membuatku ragu berjualan lewat live<br>Kolom: Sangat tidak setuju / Tidak setuju / Netral / Setuju / Sangat setuju |
| E5 | Perkiraan penurunan penjualan/engagement yang kamu rasakan akibat serangan semacam itu?<br><sub>Opsional; untuk yang berjualan.</sub> | Pilihan ganda | Tidak | Tidak ada<br>Kurang dari 10%<br>10–25%<br>25–50%<br>Lebih dari 50%<br>Tidak tahu |
| E6 | Bagaimana kamu menangani pesan semacam itu sekarang? | Kotak centang | Tidak | Menghapus manual<br>Dibiarkan lalu dijawab/diklarifikasi<br>Moderator yang menghapus<br>Memblokir pelaku<br>Tidak ditangani<br>Lainnya: … |
| E7 | Menurutmu, bagaimana pesan-pesan berikut seharusnya ditangani oleh moderasi otomatis? (“ProdukKu” = produk/merek milik kreator)<br><sub>Tidak ada jawaban benar atau salah. Jawabanmu dipakai untuk menyetel mesin deteksi.</sub> | Kisi (pilih 1 per baris) | Ya | Baris: (1) “ProdukKu jelek banget, jangan beli!”; (2) “Penipu! ProdukKu cuma bisa ngibul”; (3) “Mending pakai merek lain daripada ProdukKu”; (4) “ProdukKu vs kompetitor, jelas kompetitor menang”; (5) “ProdukKu gak jelek kok, malah bagus”; (6) “Kak, ProdukKu masih ada stok?”; (7) “Kecewa, ProdukKu rusak setelah seminggu. Ada garansi nggak?”; (8) “Game ini jelek banget alurnya”; (9) “ProdukKu agak mahal dibanding yang lain, ada diskon nggak?”<br>Kolom: Hapus / Tandai untuk ditinjau / Biarkan |
| E8 | Seberapa setuju kamu dengan pernyataan berikut? | Kisi (pilih 1 per baris) | Ya | Baris: (1) Kritik jujur dan sopan terhadap produk sebaiknya tidak dihapus; (2) Kreator berhak mengatur isi chat di live-nya sendiri; (3) Menghapus semua komentar negatif dapat merusak kepercayaan penonton; (4) Membandingkan dengan produk lain boleh selama sopan; (5) Penghapusan komentar sebaiknya transparan (penonton tahu ada moderasi)<br>Kolom: Sangat tidak setuju / Tidak setuju / Netral / Setuju / Sangat setuju |
| E9 | Bila ada fitur perlindungan merek, bagaimana kamu ingin mengaturnya? | Kotak centang | Tidak | Hapus hinaan saja<br>Hapus perbandingan dengan merek lain<br>Tandai dulu untuk saya tinjau (tidak langsung dihapus)<br>Aktif hanya saat saya berjualan<br>Saya tidak ingin memakai fitur ini<br>Lainnya: … |
| E10 | Seberapa penting fitur perlindungan merek bagimu? | Skala | Tidak | 1 = Tidak penting … 5 = Sangat penting |
| E11 | Komentar atau pengalaman tambahan tentang black campaign (opsional). | Paragraf | Tidak | (isian bebas) |

## Bagian F. Konsep solusi: JagaLive

> JagaLive adalah bot moderator untuk live chat YouTube. Kreator menambahkan @JagaLiveBot sebagai moderator (tanpa akses untuk mengubah channel). Bot menghapus spam judol otomatis, mengenali penyamaran huruf/angka, menaikkan tindakan bertahap (hapus, timeout, ban), menyimpan log yang bisa di-undo, dan punya perlindungan merek yang menghapus hinaan atau perbandingan terhadap produkmu.

| No | Pertanyaan | Jenis | Wajib | Jawaban |
|---|---|---|---|---|
| F1 | Setelah membaca ringkasan di atas, seberapa jelas konsep JagaLive bagimu? | Skala | Ya | 1 = Tidak jelas … 5 = Sangat jelas |
| F2 | Seberapa berminat kamu memakai solusi seperti ini? | Skala | Ya | 1 = Tidak berminat … 5 = Sangat berminat |
| F3 | Apa alasan utama kamu berminat atau tidak berminat? | Paragraf | Tidak | (isian bebas) |
| F4 | Seberapa penting masing-masing fitur berikut bagimu? | Kisi (pilih 1 per baris) | Ya | Baris: (1) Hapus spam judol otomatis saat live; (2) Mengenali penyamaran (huruf/angka, spasi, huruf unik); (3) Tindakan bertahap otomatis: hapus, timeout, ban; (4) Mode simulasi (hanya mencatat, tidak menghapus); (5) Whitelist kata dan pengguna (mis. “slot inventory”, moderator); (6) Log moderasi dengan Undo/Unban; (7) Lapor salah deteksi; (8) Perlindungan merek (anti black campaign); (9) Dashboard statistik per sesi live; (10) Mulai otomatis saat live dimulai<br>Kolom: Tidak penting / Kurang penting / Cukup penting / Penting / Sangat penting |
| F5 | Fitur lain yang kamu harapkan? | Paragraf | Tidak | (isian bebas) |
| F6 | Seberapa nyaman kamu menambahkan akun bot sebagai moderator di channelmu? | Skala | Ya | 1 = Tidak nyaman … 5 = Sangat nyaman |
| F7 | Kekhawatiran terbesarmu (maksimal 3)? | Kotak centang (maks. 3) | Ya | Privasi/keamanan channel<br>Bot salah menghapus pesan wajar<br>Bot gagal menangkap spam baru<br>Ketergantungan pada layanan pihak ketiga<br>Melanggar ketentuan YouTube<br>Harga<br>Pengaturan yang rumit<br>Tidak ada kekhawatiran<br>Lainnya: … |
| F8 | Dari 100 spam judol, minimal berapa yang harus tertangkap agar kamu mau memakai tools ini? | Pilihan ganda | Ya | Minimal 70<br>Minimal 80<br>Minimal 90<br>Minimal 95<br>Minimal 99 |
| F9 | Dari 1.000 pesan wajar, maksimal berapa yang boleh salah terhapus? | Pilihan ganda | Ya | 0 (tidak boleh sama sekali)<br>Maksimal 1<br>Maksimal 5<br>Maksimal 10<br>Maksimal 20 atau lebih |
| F10 | Untuk pelanggaran pertama seorang pengirim spam, tindakan apa yang kamu inginkan? | Pilihan ganda | Ya | Hapus pesan saja<br>Hapus pesan dan timeout<br>Langsung ban<br>Tandai saja, saya tinjau sendiri |
| F11 | Apakah kamu akan memakai mode simulasi (hanya mencatat) dulu sebelum mengaktifkan penuh? | Pilihan ganda | Ya | Ya, selalu<br>Mungkin<br>Tidak |
| F12 | Siapa yang biasanya memutuskan memasang tools baru untuk channelmu? | Pilihan ganda | Ya | Saya sendiri<br>Manajer/agensi<br>Tim<br>Sponsor/MCN<br>Lainnya: … |
| F13 | Dari mana kamu biasanya menemukan tools baru untuk channel? | Kotak centang | Tidak | YouTube/video tutorial<br>Komunitas Discord/Telegram/WhatsApp<br>Media sosial (X, Instagram, TikTok)<br>Rekomendasi sesama kreator<br>Pencarian Google<br>Marketplace/ekstensi<br>Lainnya: … |

## Bagian G. Penilaian demo JagaLive (opsional)

> Demo: https://GANTI-DENGAN-URL-DEMO-KAMU.vercel.app
>
> Tugas (±5 menit):
> 1. Di beranda tekan “Coba Demo”, lalu masuk sebagai Raka Pratama (Kreator Pro).
> 2. Buka Live Monitor, tekan “Mulai Live Simulasi”, amati sekitar 2 menit (spam dan serangan merek akan muncul).
> 3. Buka Log Moderasi dan batalkan satu tindakan.
> 4. Buka Filter Moderasi, cari kartu Perlindungan merek, coba satu pesan di “Coba pesan”.
> 5. Lihat halaman Billing atau harga.

| No | Pertanyaan | Jenis | Wajib | Jawaban |
|---|---|---|---|---|
| G0 | Apakah kamu sudah mencoba demo? | Pilihan ganda | Ya | Sudah, semua tugas<br>Sudah, sebagian tugas<br>Belum, lewati bagian ini → lompat ke Bagian H |
| G1 | Bagaimana hasilmu pada tiap tugas? | Kisi (pilih 1 per baris) | Ya | Baris: (1) Masuk sebagai Raka dan membuka dashboard; (2) Memulai Live Simulasi; (3) Membatalkan satu tindakan di Log Moderasi; (4) Mencoba pesan di Perlindungan merek; (5) Melihat halaman Billing/harga<br>Kolom: Berhasil tanpa bantuan / Berhasil, tapi kesulitan / Gagal / Tidak mencoba |
| G2 | Dalam 1 menit pertama di halaman utama, seberapa paham kamu apa itu JagaLive? | Pilihan ganda | Ya | Sangat jelas<br>Cukup jelas<br>Kurang jelas<br>Tidak jelas |
| G3 | Penilaian kegunaan (System Usability Scale)<br><sub>Pilih satu jawaban untuk tiap pernyataan.</sub> | Kisi (pilih 1 per baris) | Ya | Baris: (1) 1. Saya pikir saya akan sering menggunakan sistem ini.; (2) 2. Saya merasa sistem ini terlalu rumit tanpa perlu.; (3) 3. Saya merasa sistem ini mudah digunakan.; (4) 4. Saya pikir saya akan butuh bantuan orang teknis untuk bisa menggunakan sistem ini.; (5) 5. Saya merasa fitur-fitur sistem ini terintegrasi dengan baik.; (6) 6. Saya pikir ada terlalu banyak ketidakkonsistenan pada sistem ini.; (7) 7. Saya membayangkan kebanyakan orang akan belajar memakai sistem ini dengan sangat cepat.; (8) 8. Saya merasa sistem ini sangat merepotkan untuk digunakan.; (9) 9. Saya merasa sangat percaya diri menggunakan sistem ini.; (10) 10. Saya perlu belajar banyak hal sebelum bisa menggunakan sistem ini.<br>Kolom: Sangat tidak setuju / Tidak setuju / Netral / Setuju / Sangat setuju |
| G4 | Seberapa setuju kamu dengan pernyataan berikut tentang demo? | Kisi (pilih 1 per baris) | Ya | Baris: (1) Tampilannya menarik; (2) Bahasa dan teksnya mudah dipahami; (3) Live Simulasi terasa realistis; (4) Alasan penghapusan pesan di log jelas; (5) Dashboard memberi informasi yang berguna; (6) Halaman terasa cepat<br>Kolom: Sangat tidak setuju / Tidak setuju / Netral / Setuju / Sangat setuju |
| G5 | Apa yang paling kamu sukai dari demo ini? | Paragraf | Tidak | (isian bebas) |
| G6 | Apa yang membingungkan atau menyulitkan? | Paragraf | Tidak | (isian bebas) |
| G7 | Apakah kamu menemukan error/bug? Ceritakan langkahnya. | Paragraf | Tidak | (isian bebas) |
| G8 | Perangkat yang kamu pakai untuk mencoba demo? | Pilihan ganda | Tidak | HP Android<br>iPhone<br>Laptop/PC Windows<br>Mac<br>Lainnya: … |
| G9 | Seberapa mungkin kamu merekomendasikan JagaLive kepada sesama kreator? | Skala | Ya | 0 = Sangat tidak mungkin … 10 = Sangat mungkin |

## Bagian H. Harga dan kesediaan membayar

> Rencana paket (contoh): Free (10 jam live/bulan, 1 channel), Pro Rp99.000/bulan (100 jam, 3 channel, deteksi AI, log 90 hari, analitik), Business Rp349.000/bulan (jam live tanpa batas, 20 channel, log 365 hari). Pembayaran prabayar per periode.

| No | Pertanyaan | Jenis | Wajib | Jawaban |
|---|---|---|---|---|
| H1 | Berapa harga PER BULAN (Rp) di mana tools seperti ini terasa TERLALU MURAH sehingga kamu ragu dengan kualitasnya?<br><sub>Isi angka saja, mis. 20000.</sub> | Angka (Rp) | Ya | (isian bebas) |
| H2 | Berapa harga per bulan (Rp) yang terasa MURAH/BAGUS (kesepakatan yang menguntungkan)?<br><sub>Isi angka saja.</sub> | Angka (Rp) | Ya | (isian bebas) |
| H3 | Berapa harga per bulan (Rp) yang mulai terasa MAHAL, tapi masih kamu pertimbangkan?<br><sub>Isi angka saja.</sub> | Angka (Rp) | Ya | (isian bebas) |
| H4 | Berapa harga per bulan (Rp) yang terasa TERLALU MAHAL sehingga kamu tidak akan membeli?<br><sub>Isi angka saja.</sub> | Angka (Rp) | Ya | (isian bebas) |
| H5 | Paket mana yang paling cocok untukmu? | Pilihan ganda | Ya | Free<br>Pro<br>Business<br>Saya tidak akan memakai |
| H6 | Berapa jam live per bulan yang kamu butuhkan? | Pilihan ganda | Ya | Kurang dari 10<br>10–30<br>30–60<br>60–100<br>Lebih dari 100 |
| H7 | Berapa channel yang perlu dilindungi? | Pilihan ganda | Ya | 1<br>2–3<br>4–10<br>Lebih dari 10 |
| H8 | Model pembayaran yang paling kamu sukai? | Pilihan ganda | Ya | Bulanan<br>Tahunan (lebih hemat)<br>Per jam live (bayar sesuai pemakaian)<br>Sekali bayar<br>Gratis dengan batasan/iklan |
| H9 | Bila ada paket tahunan, diskon minimal berapa agar kamu tertarik? | Pilihan ganda | Ya | Tidak tertarik paket tahunan<br>10%<br>15–20%<br>Lebih dari 20% |
| H10 | Metode pembayaran yang kamu pakai? | Kotak centang | Ya | QRIS<br>Virtual Account bank<br>GoPay<br>OVO<br>DANA<br>ShopeePay<br>Kartu kredit/debit<br>Pulsa<br>Lainnya: … |
| H11 | Seberapa mungkin kamu berlangganan dalam 3 bulan ke depan? | Skala | Ya | 1 = Tidak mungkin … 5 = Sangat mungkin |
| H12 | Faktor yang paling menentukan keputusan membeli (pilih maksimal 3)? | Kotak centang (maks. 3) | Ya | Akurasi deteksi<br>Harga<br>Kemudahan pengaturan<br>Reputasi/testimoni<br>Keamanan akses channel<br>Dukungan pelanggan berbahasa Indonesia<br>Fitur perlindungan merek<br>Uji coba gratis<br>Rekomendasi kreator lain<br>Lainnya: … |
| H13 | Berapa lama uji coba gratis yang cukup untuk menilai? | Pilihan ganda | Ya | 3 hari<br>7 hari<br>14 hari<br>30 hari |
| H14 | Siapa yang akan membayar tools seperti ini? | Pilihan ganda | Ya | Saya pribadi<br>Dari penghasilan channel<br>Agensi/MCN<br>Sponsor<br>Lainnya: … |

## Bagian I. Khusus penonton live YouTube

> Bagian ini hanya untuk penonton (bukan kreator).

*Bagian ini dilewati oleh responden kreator (mereka lanjut ke Bagian J).*

| No | Pertanyaan | Jenis | Wajib | Jawaban |
|---|---|---|---|---|
| I1 | Seberapa sering kamu menonton live YouTube? | Pilihan ganda | Ya | Setiap hari<br>Beberapa kali seminggu<br>Beberapa kali sebulan<br>Jarang |
| I2 | Jenis live yang biasa kamu tonton? | Kotak centang | Ya | Gaming<br>Hiburan/talk show<br>Musik<br>Edukasi<br>Olahraga<br>Jualan/live shopping<br>Berita<br>Lainnya: … |
| I3 | Seberapa sering kamu melihat spam judol di live chat? | Pilihan ganda | Ya | Tidak pernah<br>Pernah 1–2 kali<br>Sebulan sekali<br>Beberapa kali sebulan<br>Hampir setiap live |
| I4 | Seberapa mengganggu spam judol bagimu? | Skala | Ya | 1 = Tidak mengganggu … 5 = Sangat mengganggu |
| I5 | Apa dampaknya terhadap caramu menonton? | Kotak centang | Ya | Berhenti/keluar dari live<br>Menutup atau menyembunyikan chat<br>Kepercayaanku pada channel itu menurun<br>Pernah tergoda mengeklik tautannya<br>Melaporkan ke YouTube<br>Tidak berdampak<br>Lainnya: … |
| I6 | Pernahkah kamu mengeklik tautan/bergabung ke grup dari spam judol? (jawaban anonim) | Pilihan ganda | Ya | Ya, pernah<br>Hampir, tapi tidak jadi<br>Tidak pernah<br>Lebih baik tidak menjawab |
| I7 | Bila chat sebuah channel penuh judol, kesanmu pada kreatornya? | Pilihan ganda | Ya | Terkesan membiarkan<br>Terkesan tidak peduli<br>Wajar karena ulah bot<br>Netral |
| I8 | Seberapa setuju spam judol dihapus otomatis oleh kreator? | Skala | Ya | 1 = Tidak setuju … 5 = Sangat setuju |
| I9 | Kekhawatiranmu terhadap penghapusan otomatis? | Kotak centang | Tidak | Komentar wajar ikut terhapus (sensor)<br>Komentar kritik ikut dihapus<br>Tidak tahu alasan penghapusan<br>Tidak ada kekhawatiran<br>Lainnya: … |
| I10 | Bila kreator menghapus komentar yang menjelekkan produknya, bagaimana pandanganmu? | Pilihan ganda | Ya | Wajar bila hinaan atau tuduhan tanpa dasar<br>Wajar hanya untuk hinaan, bukan kritik jujur<br>Tidak wajar, mengurangi kejujuran<br>Tergantung konteks |
| I11 | Seberapa penting transparansi (mis. keterangan “pesan dihapus moderator”) bagimu? | Skala | Ya | 1 = Tidak penting … 5 = Sangat penting |
| I12 | Menurutmu, bagaimana pesan-pesan berikut seharusnya ditangani? (“ProdukKu” = produk/merek milik kreator) | Kisi (pilih 1 per baris) | Ya | Baris: (1) “ProdukKu jelek banget, jangan beli!”; (2) “Penipu! ProdukKu cuma bisa ngibul”; (3) “Mending pakai merek lain daripada ProdukKu”; (4) “ProdukKu vs kompetitor, jelas kompetitor menang”; (5) “ProdukKu gak jelek kok, malah bagus”; (6) “Kak, ProdukKu masih ada stok?”; (7) “Kecewa, ProdukKu rusak setelah seminggu. Ada garansi nggak?”; (8) “Game ini jelek banget alurnya”; (9) “ProdukKu agak mahal dibanding yang lain, ada diskon nggak?”<br>Kolom: Hapus / Tandai untuk ditinjau / Biarkan |

## Bagian J. Penutup

> Hampir selesai. Bagian ini untuk semua responden.

| No | Pertanyaan | Jenis | Wajib | Jawaban |
|---|---|---|---|---|
| J1 | Saran atau masukan umum untuk penelitian ini atau untuk JagaLive? | Paragraf | Tidak | (isian bebas) |
| J2 | Bersediakah kamu dihubungi untuk tindak lanjut? | Pilihan ganda | Ya | Ya, wawancara singkat (10–15 menit)<br>Ya, hanya untuk mencoba produk<br>Tidak |
| J3 | Kontak (email/WhatsApp/Instagram) bila bersedia dihubungi<br><sub>Opsional. Hanya dipakai untuk menghubungimu terkait penelitian ini.</sub> | Teks singkat | Tidak | (isian bebas) |
| J4 | Dari mana kamu mengetahui survei ini? | Pilihan ganda | Tidak | Teman<br>Grup WhatsApp/Telegram<br>Media sosial<br>Dosen/kampus<br>Lainnya: … |
