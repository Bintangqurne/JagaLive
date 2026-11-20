# Worker YouTube (uji lokal)

Worker ini memoderasi **live chat YouTube sungguhan** dari komputer kamu: membaca chat siaran yang sedang live, menilainya dengan mesin yang sama dengan Live Simulasi (`packages/engine` + `packages/detection`), lalu menghapus pesan, timeout, atau ban lewat YouTube Data API v3. Semua hasil tercatat di database yang sama dengan web, jadi terlihat di dashboard (Live Monitor, Sesi Live, Log Moderasi).

Tanpa deploy: worker, web, dan Postgres berjalan di komputer lokal.

## Dua mode

| Mode | Perintah | Untuk |
|---|---|---|
| **Multi-channel** (bawaan) | `npm run worker` | Semua channel yang kreatornya sudah menekan **Hubungkan YouTube** di web. Worker membaca izin terenkripsi dari database (butuh `GOOGLE_CLIENT_ID/SECRET` klien Web dan `TOKEN_ENCRYPTION_KEY` yang sama dengan web), memantau setiap channel sendiri-sendiri, memindai ulang daftar tiap 30 detik (`--scan-interval`), dan berhenti memantau channel yang diputuskan. Izin yang dicabut hanya menghentikan channel itu, dan dicoba lagi otomatis setelah kreator menghubungkan ulang. Kuota YouTube API dihitung bersama untuk semua channel. |
| **Lokal** | `npm run worker:auth` sekali, lalu `npm run worker -- --email <akun JagaLive>` | Uji cepat satu channel dengan token di `apps/worker/.secrets/` (klien Desktop `YOUTUBE_CLIENT_ID/SECRET`), termasuk `--video` untuk channel tempat akunmu menjadi moderator. |

Opsi `--dry-run`, `--min-interval`, `--wait-interval`, dan `--quota-budget` berlaku di kedua mode.

## Dikendalikan dari dashboard

Begitu worker berjalan, kreator tidak perlu menyentuh terminal lagi:

| Di dashboard | Yang terjadi |
|---|---|
| Kartu **Bot @JagaLiveBot** (Live Monitor, Channel & Bot) | Status bot: aktif/mati/offline, menunggu siaran, memantau, atau dijeda (beserta alasannya), plus pemakaian kuota YouTube API hari ini |
| Tombol **Nyalakan bot / Matikan bot** | Mati (bawaan): worker tidak memanggil YouTube API sama sekali, 0 unit kuota. Nyala: siaran live dicari tiap `--wait-interval` (1 unit per cek) lalu dipantau. Bot mati sendiri setelah siaran selesai, jadi nyalakan sebelum tiap live. Mematikan bot saat live menghentikan pemantauan; menyalakannya lagi melanjutkan siaran yang sama |
| **Live Monitor** saat kamu live | Chat siaran asli mengalir seperti Live Simulasi: spam dicoret, label *Merek*/*Banjir*/*AI*, status per tindakan (*Mengirim ke YouTube…* → *di YouTube* / *Gagal di YouTube*), pesan pemilik channel dan moderator diberi label dan tidak bisa ditindak |
| Tombol hapus / timeout / ban pada pesan | Dicatat lalu dijalankan worker di YouTube dalam ±1–2 detik |
| **Tandai bukan spam**, atau **Undo/Unban** di Log Moderasi | Timeout/ban dicabut di YouTube (`liveChatBans.delete`). Pesan yang sudah dihapus tidak bisa dikembalikan karena YouTube tidak menyediakannya |
| **Berhenti** | Bot berhenti memantau siaran itu |
| **Mulai pantau** (muncul bila ada siaran live yang belum dipantau) | Bot memantau siaran itu, melanjutkan dari posisi chat terakhir sehingga pesan lama tidak dinilai dua kali |
| Sakelar **Mulai otomatis saat live dimulai** (Channel & Bot) | Berlaku saat bot menyala. Menyala: siaran yang ditemukan langsung dipantau. Mati: bot menunggu kamu menekan *Mulai pantau* |
| **Putuskan channel** / akun disuspend admin | Bot berhenti memantau sampai koneksi dites ulang |

Dashboard dan worker hanya berbagi database: perintah dari dashboard berupa baris data (log *Menunggu dikirim*, pencabutan ban, sesi baru/ditutup), dan worker memeriksanya tiap detik. Chat penonton disimpan sementara (300 pesan terakhir per sesi) untuk Live Monitor dan dihapus saat sesi berakhir; pesan yang ditindak tetap ada di Log Moderasi.

```
src/main.ts           CLI worker (npm run worker)
src/auth.ts           hubungkan akun YouTube sekali (npm run worker:auth)
src/worker.ts         loop: cari siaran → baca chat → nilai → catat → tindak
src/youtube/          klien REST, token OAuth, pencatat kuota
src/fake/server.ts    server YouTube PALSU untuk menguji tanpa akun Google
```

## Cara kerja

1. Mencari siaran yang sedang live milik akun YouTube yang login (`liveBroadcasts.list`), atau video tertentu dengan `--video`.
2. Bila sakelar *mulai otomatis* menyala (atau kreator menekan *Mulai pantau*), membuat sesi `LiveSession` (bukan simulasi) di channel JagaLive milik akun `--email`. Pengaturan Filter Moderasi, daftar kata, merek, dan paket diambil dari channel itu.
3. Membaca chat berkala (`liveChatMessages.list`), mengikuti jeda dari YouTube (`pollingIntervalMillis`) dengan batas bawah `--min-interval`.
4. Pesan pemilik channel dan moderator dilewati (YouTube juga tidak mengizinkan menghapusnya).
5. Hasil deteksi **dicatat dulu** dengan status *Menunggu dikirim*, baru tindakannya dikirim ke YouTube. Hasilnya per log: *Dijalankan*, *Gagal* (beserta alasannya), atau *Hanya dicatat* (aksi tandai, mode simulasi di Filter Moderasi, atau `--dry-run`).
6. Kebijakan eskalasi sama dengan simulasi: hapus → timeout → ban. Timeout dan ban juga menghapus pesannya. Bila akun yang sama akan di-ban di halaman yang sama, timeout dilewati supaya hemat kuota.
7. `nextPageToken` disimpan di sesi. Bila worker mati mendadak lalu dinyalakan lagi, sesi yang sama dilanjutkan tanpa memproses ulang pesan lama, dan tindakan yang belum terkirim dicoba lagi.
8. Sesi ditutup saat chat siaran berakhir, saat stream offline lebih dari 5 menit (putus sebentar, mis. OBS dimulai ulang, tidak menutup sesi), saat kuota jam live paket habis, saat anggaran kuota API habis, atau saat kamu menekan Ctrl+C. Durasinya masuk ke pemakaian kuota paket seperti sesi simulasi. Setelah siaran selesai, worker menunggu siaran berikutnya (kecuali dengan `--once`) dan tidak membuka ulang chat yang sudah berakhir walau YouTube masih menandainya live sesaat.
9. Galat sementara (jaringan, server YouTube atau Google, database) dicoba lagi dengan jeda yang makin panjang, sampai 1 menit. Worker hanya berhenti sendiri bila akses YouTube dicabut atau kuota habis.

## 1. Siapkan Google Cloud (sekali saja, ±15 menit)

1. Buka [console.cloud.google.com](https://console.cloud.google.com), buat project baru (mis. `jagalive-lokal`).
2. **APIs & Services → Library**: cari **YouTube Data API v3**, klik **Enable**.
3. **Google Auth Platform** (dulu *OAuth consent screen*):
   - *Branding*: isi nama aplikasi (mis. JagaLive Lokal) dan email dukungan.
   - *Audience*: jenis **External**, status **Testing**. Di **Test users**, tambahkan akun Google pemilik channel YouTube yang akan dipakai.
   - *Data access*: tambahkan scope `https://www.googleapis.com/auth/youtube.force-ssl`.
4. **Clients → Create client**: jenis aplikasi **Desktop app**. Salin *Client ID* dan *Client secret* ke `.env` di root repo:
   ```
   YOUTUBE_CLIENT_ID="....apps.googleusercontent.com"
   YOUTUBE_CLIENT_SECRET="GOCSPX-..."
   ```

Catatan:
- Saat login nanti muncul peringatan *"Google hasn't verified this app"*. Itu wajar untuk aplikasi berstatus Testing: pilih *Continue*.
- Pada status Testing, refresh token **kedaluwarsa setelah 7 hari**. Bila worker berkata akses dicabut, jalankan ulang `npm run worker:auth`.
- Client secret aplikasi desktop tidak dianggap rahasia oleh Google, tetapi tetap jangan di-commit (sudah aman di `.env`).

## 2. Siapkan channel YouTube

- Fitur live harus aktif: YouTube Studio → **Create → Go live**. Untuk channel yang belum pernah live, Google meminta verifikasi nomor telepon dan aktivasinya bisa butuh **sampai 24 jam**. Lakukan ini jauh sebelum demo.
- Cara live paling mudah untuk uji: **Webcam** langsung dari YouTube Studio (tanpa OBS), atau OBS dengan stream key. Pilih visibilitas **Unlisted** supaya tidak muncul ke publik.
- Siapkan **akun Google kedua** (atau teman) untuk mengirim chat uji. Pesan dari akun pemilik channel sendiri sengaja dilewati worker.

## 3. Jalankan

Terminal terpisah, dari root repo:

```bash
npm run db:local                      # 1: Postgres lokal (biarkan berjalan)
npm run db:deploy && npm run db:seed  # 2: sekali, bila belum
npm run dev                           # 3: dashboard di http://localhost:3000 (opsional, untuk melihat hasil)
npm run worker:auth                   # 4: sekali: browser terbuka, login akun pemilik channel
npm run worker -- --email raka@example.com --dry-run   # 5: mulai dengan mode uji
```

`--email` adalah akun JagaLive yang pengaturannya dipakai. `raka@example.com` dari seed sudah lengkap (paket Pro, merek "RakaGear", Mode Darurat menyala).

Pilihan lain:

| Opsi | Fungsi |
|---|---|
| `--dry-run` | Catat saja, tanpa menghapus/timeout/ban di YouTube |
| `--video <id>` | Pantau video tertentu (akun yang login harus pemilik atau moderator channel itu) |
| `--once` | Berhenti setelah satu siaran selesai |
| `--min-interval <ms>` | Jeda minimum antar-baca chat (bawaan 10000) |
| `--wait-interval <ms>` | Jeda mengecek apakah sudah live selama bot menyala (bawaan 60000; tiap cek 1 unit kuota). Saat bot dimatikan dari dashboard tidak ada pengecekan sama sekali; `--video` mengabaikan sakelar bot |
| `--quota-budget <unit>` | Anggaran kuota API harian worker (bawaan 10000) |

## 4. Checklist uji dengan siaran sungguhan

1. Mulai live (Unlisted), lalu jalankan worker dengan `--dry-run`. Terminal harus menampilkan *Siaran ditemukan* dan nomor sesi.
2. Dari akun kedua, kirim pesan wajar (`halo bang dari bandung`) dan spam (`S L O T  G A C O R hari ini wajib coba`, `dep0 10rb lgsg dpt bonus`). Terminal menampilkan `✗ Hapus · ...` untuk spam; pesan wajar tidak muncul sebagai deteksi.
3. Buka dashboard sebagai Raka: kartu bot berstatus *Online · Memantau*, dan **Live Monitor** menampilkan chat siaran itu (tindakan berstatus *Hanya dicatat* karena `--dry-run`). **Sesi Live → sesi itu** menampilkan kartu *Tindakan di YouTube*.
4. Ctrl+C, lalu jalankan lagi **tanpa** `--dry-run`. Kirim spam dari akun kedua: pesan hilang dari chat YouTube dan di Live Monitor berlabel *di YouTube*. Spam kedua → akun kedua kena timeout 5 menit (kebijakan bawaan).
5. Coba kontrol dari dashboard: hapus satu pesan wajar dengan tombol di Live Monitor (hilang dari YouTube dalam ±2 detik), lalu tekan **Tandai bukan spam** pada pesan yang membuat akun kedua di-timeout: timeout-nya dicabut dan akun itu bisa chat lagi.
6. Tekan **Berhenti**, lalu **Mulai pantau** pada kartu bot: pemantauan berlanjut tanpa menilai ulang pesan lama.
7. Akhiri siaran: sesi tertutup sendiri dengan alasan *Siaran selesai* dan muncul di Sesi Live.

## Kuota YouTube Data API

Proyek Google Cloud baru mendapat **10.000 unit per hari** (reset tengah malam waktu Pasifik, ±14.00/15.00 WIB).

| Panggilan | Unit |
|---|---|
| Baca chat (`liveChatMessages.list`) | 5 |
| Hapus pesan (`liveChatMessages.delete`) | 20 |
| Timeout atau ban (`liveChatBans.insert`) | 200 |
| Mencabut timeout/ban (`liveChatBans.delete`) | 200 |
| Cari siaran, info channel/video | 1 |

Membaca chat tiap 10 detik (bawaan) memakai ±1.800 unit per jam, jadi kuota harian cukup untuk ±3 jam pemantauan ditambah beberapa puluh tindakan. Untuk respons lebih cepat turunkan `--min-interval` (mis. `5000` ≈ 3.600 unit per jam, ±2 jam pemantauan). Worker mencatat perkiraan pemakaiannya di `apps/worker/.secrets/quota.json` dan berhenti sebelum melewati `--quota-budget`; angka resmi ada di Google Cloud Console → *APIs & Services → Quotas*. Bila kuota sudah hampir habis, timeout/ban yang tidak terkirim tercatat *Gagal* dengan alasan kuota.

## Uji tanpa akun Google (server palsu)

Server palsu meniru API yang dipakai worker, lengkap dengan perilaku yang penting diuji: akun yang di-ban berhenti mengirim pesan, satu akun yang pesannya tidak bisa dihapus, satu galat 503 sesaat, satu jawaban 401 (memaksa penyegaran token), dan chat yang berakhir sendiri. Skenario tambahan lewat variabel lingkungan: `FAKE_OFFLINE=5-9` (stream offline pada detik ke-5 sampai ke-9), `FAKE_LINGER=1` (siaran masih tercantum live setelah chat berakhir), `FAKE_REAUTH_AT=5` (penyegaran token gagal sesaat), `FAKE_TOTAL` (jumlah pesan).

```bash
npm run fake-youtube -w apps/worker     # terminal 1 (port 8790)
```

Lalu, di terminal lain (PowerShell):

```powershell
$env:YOUTUBE_CLIENT_ID="fake"; $env:YOUTUBE_CLIENT_SECRET="fake"
$env:YOUTUBE_API_BASE="http://127.0.0.1:8790/youtube/v3"
$env:YOUTUBE_TOKEN_URL="http://127.0.0.1:8790/token"
$env:YOUTUBE_AUTH_URL="http://127.0.0.1:8790/o/oauth2/auth"
$env:WORKER_TOKEN_FILE="$PWD\apps\worker\.secrets\fake-token.json"
npm run worker:auth
npm run worker -- --email raka@example.com --once --min-interval 1000
```

`GET http://127.0.0.1:8790/_state` memperlihatkan pesan yang sudah dihapus, akun yang di-ban, dan ban yang dicabut. Selama worker dan server palsu berjalan, semua kontrol dashboard di atas bisa dicoba di `npm run dev` tanpa siaran sungguhan.

## Batasan versi ini

- Satu worker untuk satu akun JagaLive; jalankan di komputer kamu. Belum ada antrean/penjadwal untuk banyak channel sekaligus, dan login web masih login demo (belum Google OAuth).
- Pesan yang sudah dihapus tidak bisa dikembalikan (YouTube tidak menyediakannya); Undo hanya mencabut timeout/ban.
- Membaca chat memakai polling. YouTube menyarankan `liveChatMessages.streamList` (streaming) untuk menghemat kuota; itu langkah berikutnya bila worker dipakai lama.
- Penghitungan kuota worker adalah perkiraan dari sisi worker.
