# JagaLive

SaaS moderator live chat YouTube yang otomatis menghapus spam judi online ("judol"). Bot: **@JagaLiveBot**.

Karya untuk **Web App Competition TECHCOMFEST 2027**, sub-tema **Smart Lifestyle & Digital Wellbeing** (SDG 3). Situs: **https://jagalive.qurne.com**

**Masalahnya:** kolom komentar dan live chat YouTube Indonesia dibanjiri promosi situs judi online yang disamarkan (`𝐆𝐀𝐑𝐔𝐃𝐀𝐇𝐎𝐊𝐈`, `PU L AU 7 7 7`, `g4c0r`) sehingga lolos filter kata bawaan YouTube. Penonton, termasuk anak dan remaja, terpapar setiap hari, sementara kreator tidak sanggup menghapusnya satu per satu.
**Solusinya:** JagaLive memoderasi live chat secara otomatis dan menyediakan **Cek Video** untuk memeriksa kolom komentar video mana pun, dengan alasan yang jelas untuk setiap temuan.

Semua fitur bisa didemokan lewat akun demo **tanpa akun Google**: live chat dan pembayaran disimulasikan, sedangkan mesin deteksi, dashboard, dan panel admin bekerja sungguhan di atas database. Cek Video membaca komentar asli dari YouTube Data API.

## Yang bisa dicoba

| Area | Isi |
|---|---|
| Landing (`/`) | Hero, mockup chat sebelum/sesudah, demo interaktif (ketik pesan, mesin deteksi menilai langsung), harga bulanan/tahunan, FAQ |
| Docs, changelog, harga | `/docs`, `/changelog` (pola judol baru), `/pricing` |
| Login demo (`/login`) | Pilih akun: kreator Pro, kreator baru (untuk wizard), atau admin |
| Onboarding | Wizard 4 langkah: pilih channel, tambahkan bot sebagai moderator, atur filter, tes koneksi |
| Dashboard kreator | Ringkasan, **Live Monitor** (aliran chat simulasi real-time + aksi manual), sesi + detail, log moderasi (filter, Undo/Unban, lapor salah deteksi), filter moderasi, channel & bot, billing (checkout simulasi) |
| Paket dan kuota | Masa berlaku paket diberlakukan: Free bergulir bulanan dan kuota reset; paket berbayar yang lewat periode menunggak 7 hari lalu turun ke Free; retensi log dan analitik mengikuti paket; notifikasi di lonceng berasal dari kejadian nyata |
| Deteksi tambahan | Nama akun, banjir pesan kembar, Mode Darurat (sensitivitas naik saat serangan), dan penilai AI sementara (paket Pro). Halaman Analitik dan ekspor CSV untuk paket dengan analitik |
| **Cek Video** (`/dashboard/cek`) | Tempel link video YouTube mana pun: hingga ±500 komentar terbaru dinilai mesin deteksi, termasuk huruf hias, huruf dipecah/ditempel, dan nama situs yang dipromosikan ramai-ramai oleh banyak akun. Setiap temuan disertai alasan. Untuk video milik sendiri (channel terhubung) ada pilihan menghapus komentar terpilih. Batas 6 pemeriksaan per menit |
| **Pengaduan** (`/dashboard/complaints`, admin `/admin/complaints`) | Kreator melaporkan salah deteksi, spam yang lolos, bug, atau masalah akun/tagihan (bisa langsung dari hasil Cek Video). Admin memfilter per status (Baru, Diproses, Selesai), membalas, dan balasannya tampil di riwayat kreator. Maksimal 10 pengaduan per akun per hari |
| Tema tampilan | Landing bergaya cyberpunk; dashboard punya pilihan tema (Cyberpunk, Midnight, Neo Brutalism) dan mode terang/gelap |
| Perlindungan merek | Kreator mengisi nama produk; pesan yang menghina atau membandingkan produk ikut dihapus (anti black campaign). Pujian, pertanyaan, dan negasi ("gak jelek kok") aman. Ada kotak "Coba pesan", dan Live Simulasi memuat kampanye hitam terhadap produk |
| Panel admin | Ringkasan bisnis (MRR, churn), pengguna, paket (CRUD), transaksi (refund), deteksi (aturan, antrean laporan, uji pesan), status sistem + log audit |
| Worker YouTube (lokal) | `apps/worker`: memoderasi live chat YouTube **sungguhan** dari komputer sendiri (hapus, timeout, ban lewat YouTube Data API), memakai mesin dan pengaturan yang sama. Dikendalikan dari dashboard: chat siaran asli tampil di Live Monitor, aksi manual dan Undo/Unban dijalankan di YouTube dalam ±1–2 detik, tombol Berhenti/Mulai pantau, sakelar mulai otomatis, dan kartu status bot. Panduan: [apps/worker/README.md](apps/worker/README.md) |

## Skenario demo (±8 menit)

1. **Landing**: scroll ke demo interaktif, tempel `G4C0R maxwin hari ini, wd cepat di s l o t 777` lalu `bro slot inventory gue penuh banget nih` (yang kedua aman).
2. **Login sebagai Sari** (kreator baru): jalani wizard onboarding sampai dashboard.
3. **Keluar, login sebagai Raka** (Pro, data lengkap): lihat Ringkasan, lalu **Live Monitor**, tekan *Mulai Live Simulasi*. Spam muncul merah dan dicoret, serangan bot datang mendadak, counter naik. Coba tombol hapus/timeout/ban manual pada pesan, lalu *Berhenti*.
4. **Log Moderasi**: filter, batalkan satu tindakan, laporkan satu salah deteksi. **Sesi Live → detail**: grafik spam per menit.
4b. **Perlindungan merek** (Raka sudah punya produk "RakaGear"): di **Filter Moderasi**, coba kartu *Coba pesan* dengan `RakaGear jelek banget` lalu `RakaGear gak jelek kok`. Di Live Monitor, tunggu ±2 menit (setelah serangan spam pertama): gelombang "kampanye hitam" muncul dan dihapus, sementara pujian tetap lolos. Layernya tercatat **Merek** di log.
4c. **Cek Video** (menu *Cek Video*): tempel link video YouTube yang sedang diserang bot judol, lihat persentase komentar judol, alasan per komentar, dan nama situs yang dipromosikan banyak akun. Bandingkan dengan video yang bersih (0%).
4d. **Pengaduan** (menu *Pengaduan*): kirim laporan salah deteksi; lalu sebagai Admin buka *Pengaduan*, klik *Tangani*, ubah status ke *Selesai* dan tulis balasan. Balasan muncul di riwayat pengaduan kreator.
5. **Billing**: *Perpanjang periode* atau naik paket, pilih QRIS, bayar (simulasi), lihat tagihan baru.
6. **Keluar, login sebagai Admin**: Ringkasan Bisnis, **Deteksi → Laporan** (setujui laporan tadi dan buat aturan pengecualian), **Uji pesan**, **Paket**, lalu **Status Sistem → Log audit** (semua aksi tercatat).
7. **Opsional, siaran YouTube sungguhan** (butuh worker lokal, lihat [apps/worker/README.md](apps/worker/README.md)): live di YouTube (Unlisted), jalankan `npm run worker`, lalu buka Live Monitor sebagai Raka. Chat asli muncul dan spam terhapus di YouTube. Hapus atau ban satu pesan dari dashboard, lalu *Tandai bukan spam* untuk mencabut ban-nya, dan tunjukkan perubahannya langsung di layar YouTube.
   Untuk situs online, cukup jalankan `powershell -ExecutionPolicy Bypass -File jalan-bot.ps1` (sekali isi `apps/worker/.env.neon` dengan `DATABASE_URL` Neon): skrip menyalakan model AI, tunnel, dan worker yang tersambung ke database situs online.

## Struktur

```
apps/web             Next.js 16 (landing, dashboard kreator, admin, API)
apps/worker          Worker live chat YouTube sungguhan (Node, dijalankan lokal) + server YouTube palsu untuk uji
packages/db          Prisma 7 + PostgreSQL: schema, migrasi, seed
packages/detection   Mesin deteksi judol + unit test (lihat packages/detection/README.md)
packages/engine      Inti moderasi bersama web dan worker: perangkai deteksi per pesan, eskalasi, penulisan log atomik
packages/shared      Konstanta paket, schema Zod (kebijakan eskalasi), util kuota dan statistik sesi
```

Detail `apps/web`:

```
src/app/(marketing)/(site)/   landing, /pricing, /changelog, /privacy, /terms, /docs
src/app/(auth)/               /login, /register (ditutup selama demo)
src/app/(onboarding)/         wizard onboarding
src/app/(dashboard)/dashboard dashboard kreator
src/app/(admin)/admin         panel admin
src/app/api/                  /api/detect (demo landing), /api/live/[id]/stream (SSE), /api/scan (Cek Video), /api/health
src/lib/scan, components/scan Cek Video: ambil komentar YouTube, analisis per video, hapus komentar milik sendiri
src/components/ui             komponen dasar shadcn/ui
src/components/layout         AppShell: sidebar, header, palet perintah ⌘K
src/components/marketing      navbar, footer, section landing, komponen HUD (cyber.tsx)
src/components/data-table     tabel data (TanStack Table)
src/lib/live                  Live Simulasi: provider, mesin, aksi
src/lib/dashboard, lib/admin  query, server action, skema form
src/lib/billing               antarmuka PaymentGateway + SimulatedGateway
content/docs, content/changelog   konten MDX
```

## Setup lokal

Prasyarat: Node.js ≥ 22. Tidak perlu Docker maupun akun database; Postgres lokal sudah bawaan proyek.

```bash
npm install
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
npm run db:local              # Terminal 1: Postgres lokal, biarkan berjalan
npm run db:deploy             # Terminal 2: terapkan migrasi
npm run db:seed               # isi data demo (aman diulang: mengosongkan lalu mengisi ulang)
npm run dev                   # http://localhost:3000
```

`npm run db:seed` juga cara tercepat **mengembalikan data demo ke kondisi awal** sebelum presentasi.

Landing page tetap tampil tanpa database (harga memakai definisi bawaan yang sama dengan seed); login, dashboard, dan admin membutuhkannya.

### Variabel lingkungan (`.env` di root repo)

| Variabel | Fungsi |
|---|---|
| `DATABASE_URL` | Koneksi database untuk aplikasi (di Neon: yang pooled, host berisi `-pooler`) |
| `DIRECT_URL` | Koneksi langsung untuk migrasi dan seed (di Neon: tanpa pooler) |
| `SESSION_SECRET` | Kunci tanda tangan cookie sesi, ≥ 32 karakter. Boleh kosong saat `npm run dev`; **wajib** di production |
| `DEMO_MODE` | `true` mengaktifkan login demo dan Live Simulasi |
| `DEMO_ADMIN` | `false` menutup login admin demo. **Wajib** saat situs dibuka ke internet (mis. lewat tunnel), karena login demo tidak memakai password. Admin demo juga tidak bisa melihat identitas atau menindak akun asli (masuk lewat Google) |
| `NEXT_PUBLIC_APP_URL` | URL publik situs (dipakai sitemap, robots, metadata) |
| `DATABASE_POOL_MAX` | Opsional: ukuran pool koneksi per proses (bawaan 10 lokal, 3 di Vercel) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Masuk/Daftar dengan Google: klien OAuth jenis **Web application** (berbeda dari klien Desktop worker) dengan *Authorized redirect URI* `<NEXT_PUBLIC_APP_URL>/api/auth/google/callback` |
| `ADMIN_EMAILS` | Opsional: email (dipisah koma) yang otomatis menjadi admin saat masuk dengan Google |
| `TOKEN_ENCRYPTION_KEY` | Wajib untuk menghubungkan channel: kunci 32 byte (base64url) untuk mengenkripsi izin YouTube di database. Jangan diganti setelah ada channel terhubung |
| `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY` | Opsional: kunci **Midtrans Sandbox**. Bila diisi, pembelian paket memakai popup Snap (mode uji, tanpa uang sungguhan); kosong = simulasi lokal. `MIDTRANS_IS_PRODUCTION=true` ditolak. Webhook: `/api/payments/midtrans/notify` |
| `GOOGLE_TTS_API_KEY` | Opsional: suara pembaca donasi dari **Google Cloud Text-to-Speech** (perempuan, Bahasa Indonesia, dipilih otomatis; `GOOGLE_TTS_VOICE` untuk menetapkan). Urutan cadangan: Google → model lokal (`ml/judol` `/tts`) → suara browser |
| `JUDOL_ML_URL` | Opsional: alamat layanan model judol (mis. `http://127.0.0.1:8765`, jalankan `ml/judol/server.py`). Bila diisi, deteksi AI zona abu-abu memakai model; bila layanan mati otomatis kembali ke penilai heuristik. Opsi lain: `JUDOL_ML_MIN_SCORE` (0.5), `JUDOL_ML_TIMEOUT_MS` (1500) |
| `YOUTUBE_API_KEY` | Cek Video: API key YouTube Data API v3 (Google Cloud → Credentials → Create API key, batasi ke YouTube Data API v3). Kosong = Cek Video hanya memakai data contoh |
| `JUDOL_ML_TOKEN` | Opsional: token Hugging Face (Read) bila layanan model dijalankan di Hugging Face Space private (`ml/judol/space/`); dikirim sebagai `Authorization: Bearer`. `JUDOL_ML_URL` diisi alamat Space, mis. `https://<user>-jagalive-judol.hf.space` |
| `GOOGLE_REDIRECT_URI` | Opsional: menimpa redirect URI bila berbeda dari `NEXT_PUBLIC_APP_URL` |
| `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET` | Hanya untuk worker: klien OAuth "Desktop app" dari Google Cloud (lihat `apps/worker/README.md`) |

Perintah lain: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run db:studio`. Setelah mengubah `packages/db/prisma/schema.prisma`, buat migrasi dengan `npm run db:migrate`.

## Akun demo (hasil seed)

| Peran | Email | Keterangan |
|---|---|---|
| Admin | admin@example.com | Panel admin |
| Kreator | raka@example.com | Paket Pro, sudah onboarding, 15 sesi + ±400 log |
| Kreator baru | sari@example.com | Paket Free; selalu mulai dari awal tiap kali masuk, untuk mendemokan wizard |

Login demo hanya aktif saat `DEMO_MODE=true`.

## Cara kerja singkat

- **Mesin deteksi** (`packages/detection`): normalisasi teks (huruf mirip, leetspeak, spasi/simbol), aturan kata kunci, regex, dan domain, skor gabungan (noisy-OR), ambang sesuai sensitivitas, whitelist, dan reputasi pelaku. Aturan global dibaca dari tabel `GlobalRule` (dikelola admin, cache 30 detik).
- **Perlindungan merek** (`packages/detection/src/brand.ts`): layer `BRAND`. Nama produk dan petunjuk (kata hinaan atau perbandingan) harus berada di klausa yang sama; kalimat negasi ("gak jelek") dibiarkan. Pelanggaran hanya dihapus, tanpa eskalasi timeout/ban dan tanpa catatan reputasi.
- **Live Simulasi**: `MockProvider` membangkitkan chat deterministik (pesan ke-n = f(seed, n)) lewat antarmuka `LiveChatProvider`. Route SSE memproses pesan, tiap pesan diklaim atomik lewat `LiveSession.processedUntil` sehingga dua tab tidak menggandakan log. Kuota jam live dihitung dari durasi sesi.
- **Worker YouTube**: `npm run worker` (mode multi-channel) memantau semua channel yang dihubungkan kreator lewat dashboard, satu worker per channel dengan izin terenkripsi dari database; channel baru ikut terpantau dan channel yang diputuskan berhenti tanpa menyalakan ulang worker. Memakai inti yang sama (`packages/engine`) dengan Live Simulasi. Log ditulis dulu (status *Menunggu dikirim*), baru tindakan dikirim ke YouTube, dan hasilnya (*Dijalankan*/*Gagal*/*Hanya dicatat*) disimpan per log. `nextPageToken` disimpan di sesi supaya worker yang dinyalakan ulang melanjutkan tanpa memproses ulang. Web dan worker hanya berbagi database: worker menulis chat terbaru (`LiveChatMessage`, 300 pesan per sesi, dihapus saat sesi selesai) dan detaknya (`WorkerHeartbeat`); dashboard mengirim perintah sebagai data (aksi manual = log *Menunggu dikirim*, Undo = `unbanStatus`, Mulai pantau/Berhenti = sesi dibuat/ditutup) yang diperiksa worker tiap detik. Alasan setiap sesi berakhir tersimpan di `LiveSession.endReason`.
- **Deteksi banjir**: teks kembar dari banyak akun baru ditindak bila juga punya ciri promosi (ajakan, kontak, iming-iming uang, tautan) atau sinyal aturan, supaya penonton asli yang kompak ("selamat ulang tahun bang") tidak ikut terhapus.
- **Masuk dengan Google**: OAuth 2.0 *authorization code* + PKCE tanpa SDK (`src/lib/auth/google.ts`, route `/api/auth/google/start` dan `/callback`). State disimpan di cookie bertanda tangan 10 menit; akun dicocokkan lewat ID Google lalu email terverifikasi; akun baru mendapat paket Free dan masuk wizard onboarding. Login demo tetap tersedia selama `DEMO_MODE=true`.
- **Donasi ala Saweria** (menu Donasi): kreator punya halaman publik `/d/<nama>`; penonton membayar lewat Midtrans (Sandbox) dan donasi muncul sebagai alert di OBS lewat URL overlay rahasia (`/overlay/<token>/alert`, SSE) dengan text-to-speech opsional. Pesan dan nama donatur diperiksa mesin anti-judol yang sama: pesan yang terdeteksi tetap menjadi alert tetapi diganti "Pesan ini tidak dapat ditampilkan" dan tidak dibacakan; kreator tetap bisa membacanya di dashboard. Alert uji, putar ulang, dan ganti URL overlay tersedia. **Suara alert bisa diatur kreator**: efek saat muncul (ting, koin, lonceng, fanfare, tanpa suara, atau unggah MP3/WAV/OGG sendiri maks 1 MB, divalidasi dari isi berkas), volume, serta suara pembaca Google (pilih dari daftar, ada contoh dengar) dan volumenya. **Tampilan alert bisa diatur** (posisi, warna, animasi, ukuran) plus gambar/GIF (PNG/JPG/GIF/WEBP maks 2 MB, dicek dari isi berkas) dengan gambar spesial untuk donasi besar. Ada juga widget target donasi (`/overlay/<token>/goal`), leaderboard (`/overlay/<token>/leaderboard?period=day|month|all`), **running text** donasi terbaru (`/overlay/<token>/ticker`), dan **live chat bersih** (`/overlay/<token>/chat`) yang hanya menampilkan pesan yang lolos moderasi (dibaca dari feed beserta vonisnya, jadi spam tidak pernah sempat tampil), serta **saldo & penarikan (simulasi)**: biaya platform berjenjang menurut paket (Free 5%, Pro 4%, Business 3%) yang dikunci per donasi saat lunas, donasi di bawah Rp50.000 hanya lewat QRIS/e-wallet (biaya tetap VA lebih besar dari biaya platform), minimal tarik Rp50.000, biaya tarik Rp2.500, nomor rekening hanya disimpan 4 digit terakhir; admin mencairkan atau menolak di `/admin/payouts`. Tidak ada transfer uang sungguhan.
- **Paket berbasis kuota YouTube API**: Free 5 jam, Pro 40 jam (2 channel), Business 200 jam (10 channel) per bulan. Kuota YouTube Data API (10.000 unit/hari) dipakai bersama semua pelanggan, dan worker membaca chat tiap 10 detik (±1.800 unit per jam), jadi jam live harus dibatasi; untuk produksi ajukan tambahan kuota ke Google (YouTube API Services – Quota Extension).
- **Hubungkan channel YouTube** (akun Google): tombol *Hubungkan YouTube* meminta izin `youtube.force-ssl` secara offline (`/api/youtube/connect`). Refresh token disimpan terenkripsi AES-256-GCM (`YoutubeConnection`, kunci `TOKEN_ENCRYPTION_KEY`). Onboarding menampilkan channel milik akun itu dari YouTube (dipilih ulang di server untuk verifikasi kepemilikan); *Tes koneksi* memeriksa izin, akses channel, izin moderasi, dan fitur live; *Putuskan channel* mencabut izin di Google. Akun demo tetap memakai channel contoh.
- **Auth demo**: cookie sesi bertanda tangan (JWT HS256, HTTP-only). `src/proxy.ts` hanya pemeriksaan cepat; otorisasi sebenarnya di `src/lib/auth/dal.ts`, yang membaca ulang peran dan status akun dari database pada setiap halaman, server action, dan route handler.
- **Billing**: `PaymentGateway` (antarmuka) dengan `SimulatedGateway`; transaksi dibuat, "dibayar", lalu langganan aktif satu periode penuh dan kuota direset (prabayar).
- **Audit**: setiap aksi admin tercatat di `AdminAuditLog`.
- **Pengaman panel admin di mode demo** (siapa pun bisa masuk sebagai admin): akun demo (Admin, Raka, Sari) tidak bisa disuspend atau diganti paketnya. Aturan global diperiksa sebelum disimpan: regex yang bisa membuat sistem macet ditolak (pola bersarang seperti `(a+)+` ditolak langsung, sisanya diuji pada pesan 1.000 karakter di dalam `node:vm` berbatas waktu), dan aturan yang terlalu luas ditolak bila meloloskan ≥ 2 contoh spam atau menjaring ≥ 2 contoh pesan wajar dari korpus uji (`packages/detection/src/rule-impact.ts`).

## Pengujian

```bash
npm test          # unit test: detection (343), web (229), engine (31), shared (33), db (21), worker (7)
npm run lint && npm run typecheck && npm run build
```

Selain itu, alur utama sudah diuji end-to-end di browser terhadap build produksi (auth, Live Simulasi, dashboard kreator, panel admin, tampilan mobile).

### Hasil uji deteksi pada komentar YouTube asli

Diuji pada 113 video YouTube Indonesia (±16.500 komentar). Aturan dikunci dulu, lalu komentar promosi dilabel tanpa melihat hasil mesin (uji buta):

| Data | Cek Video: promosi tertangkap | Komentar wajar salah ditandai |
|---|---|---|
| Gelombang 1 (63 video) | 166 / 206 | 2 |
| Gelombang 2 (50 video) | 23 / 29 | 0 |

Sebagai pembanding, versi sebelumnya hanya menangkap 12/206 dan 8/29. Trik baru yang ditemukan dari uji ini (huruf dipecah, ditempel ke kata lain, kampanye satu nama situs oleh banyak akun) sudah ditambahkan beserta test-nya. Keterbatasan: promosi berteks polos tanpa ciri judol (mis. hanya nama situs baru) masih bisa lolos. Komentar asli yang dipakai untuk uji tidak disertakan di repo.

## Deploy ke Vercel + Neon

1. **Neon**: buat project, salin dua URL: *pooled* (`DATABASE_URL`) dan *direct* (`DIRECT_URL`). Pilih region yang dekat dengan region fungsi Vercel (mis. Singapura).
2. **Migrasi dan seed** dari komputer lokal, dengan kedua URL Neon di `.env`:
   ```bash
   npm run db:deploy
   npm run db:seed
   ```
3. **Vercel**: *Add New → Project*, impor repo ini, lalu atur:
   - *Root Directory*: `apps/web` (aktifkan *Include source files outside of the Root Directory*).
   - *Framework*: Next.js. Install otomatis menjalankan `prisma generate` lewat `postinstall` di root.
   - *Environment Variables*: `DATABASE_URL`, `DIRECT_URL`, `SESSION_SECRET` (acak, ≥ 32 karakter), `DEMO_MODE=true`, `NEXT_PUBLIC_APP_URL` (URL Vercel kamu), dan `YOUTUBE_API_KEY` untuk Cek Video.
4. **Cek**: buka `/api/health` (harus `{"ok":true,...}`), lalu jalankan skenario demo di atas.

Catatan latensi: setiap query ke database cloud memakan waktu sebesar jarak ke server database. Dari Indonesia ke Neon `us-east-1` sekitar 280 ms per query, sehingga halaman berat terasa lambat bila aplikasi dijalankan di komputer lokal tetapi database di Neon. Di Vercel, pilih *Function Region* yang sama dengan region Neon (`iad1` untuk `us-east-1`, bawaan Vercel) agar query ke database cepat; hanya perjalanan browser ke server yang jauh. Skrip `db:seed` sudah memakai batas waktu transaksi yang longgar untuk kasus ini.

Catatan produksi:
- Rute SSE Live Monitor memakai `maxDuration = 60`; koneksi disambung ulang otomatis oleh browser dan melanjutkan dari pesan terakhir.
- Pembatas laju `/api/detect` bersifat per-instance (di memori); cukup untuk demo.
- Untuk peluncuran sungguhan: set `DEMO_MODE=false`, ganti login demo dengan OAuth, jalankan worker (`apps/worker`) sebagai layanan terpisah dengan token per channel, dan sambungkan payment gateway nyata lewat antarmuka yang sudah ada.

## Pemecahan masalah

| Gejala | Penyebab dan solusi |
|---|---|
| Login menampilkan "Database belum terhubung" | Postgres belum jalan: `npm run db:local`, lalu `npm run db:deploy` dan `npm run db:seed` |
| Login menolak membuat sesi di production | `SESSION_SECRET` belum diisi atau kurang dari 32 karakter |
| Landing tampil, dashboard error | `DATABASE_URL` salah, atau migrasi belum diterapkan |
| Data demo berantakan setelah banyak mencoba | `npm run db:seed` untuk mengembalikan kondisi awal |
| Perubahan skema tidak terbaca | `npm run db:generate` lalu mulai ulang server |
| Database tiba-tiba tidak bisa dihubungi (`P1001`/`ECONNRESET`) setelah `npm install` | `npm install` dijalankan saat `npm run db:local` masih menyala, sehingga berkas Postgres bawaan gagal diganti. Hentikan `db:local` (Ctrl+C), jalankan `npm install` lagi, lalu nyalakan `db:local`. Data di `.local/pg-data` tidak hilang |

## Desain dan tema

Tampilan JagaLive didesain ulang sendiri dari titik awal kerangka open-source:

- **Tiga preset tema buatan sendiri** (`src/styles/themes.css`, `src/lib/theme.ts`): **Cyberpunk** (bawaan, hitam + biru neon #0567FB + oranye #FD6118 dari logo JagaLive), **Midnight** (kaca buram nila), dan **Neo Brutalism** (garis tebal, bayangan keras, pastel), masing-masing dengan mode terang/gelap. Preset berlaku di landing dan dashboard dan dipilih dari menu tema.
- **Halaman publik** (landing, Cek Video, docs, changelog, login, donasi, 404) memakai komponen bergaya HUD sendiri di `components/marketing/cyber.tsx`. Screenshot bawaan diganti mockup JSX JagaLive (Live Monitor, log moderasi).
- **Dashboard bergaya HUD JagaLive**: sidebar dengan panel status channel dan paket, label menu `// UTAMA`, penanda menu aktif bercahaya, tombol keluar langsung di kaki sidebar, header dengan penanda area, kartu statistik dengan braket sudut (`components/dashboard/hud.tsx`), dan filter tabel berbentuk chip.
- **Komponen dasar open-source** (lisensi MIT): primitive **shadcn/ui** (`components/ui/`, Radix UI), tabel data di atas **TanStack Table**, dan animasi **Magic UI** di landing. Isi, alur, dan seluruh fitur (mesin deteksi, Live Monitor, Cek Video, billing, panel admin, donasi) ditulis untuk JagaLive.

## Fase pengerjaan

1. ✅ Monorepo, database, seed
2. ✅ Kerangka UI, landing
3. ✅ Mesin deteksi + test, demo interaktif
4. ✅ Auth demo, onboarding
5. ✅ Live Simulasi
6. ✅ Dashboard kreator
7. ✅ Panel admin
8. ✅ Polishing; deploy ke Vercel + Neon
9. ✅ Masa paket, hak paket, deteksi tambahan, notifikasi, analitik
10. ✅ Worker YouTube lokal (uji dengan siaran sungguhan)
11. ✅ Cek Video, pilihan tema dashboard, uji deteksi pada 113 video YouTube asli
