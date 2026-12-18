# Model dan layanan prediksi judol

Model teks yang memberi skor tiga jenis pesan judi online: **promo**, **diskusi**, dan **partisipasi**. Dilatih di proyek Social-Mesh
(IndoBERTweet, data komentar YouTube, X, Threads, dan TikTok yang dinilai satu per satu). Folder ini hanya berisi model dan layanan untuk
memakainya; web JagaLive memanggilnya lewat HTTP.

```
ml/judol/
  server.py          layanan HTTP (hanya 127.0.0.1)
  requirements.txt   torch, transformers, numpy
  model/             weights.pt (442 MB, TIDAK masuk Git), config.json, tokenizer, base/
```

## Menjalankan

```
cd ml/judol
python -m venv .venv
.venv\Scripts\activate            (Windows)   atau   source .venv/bin/activate
pip install -r requirements.txt
python server.py
```

Tunggu sampai muncul `judol service ready on http://127.0.0.1:8765` (sekitar 30 detik). Memakai GPU bila ada; di CPU tetap jalan, lebih lambat.
Pengaturan: `--port` atau `JUDOL_PORT`, `--model` atau `JUDOL_MODEL_DIR`.

`model/weights.pt` tidak ada di Git karena besar. Di komputer lain, salin folder `model/` dari komputer ini
(sumber aslinya `Social-Mesh/data/export/results/judol-model/`).

## API

### `GET /health`

```json
{ "ok": true, "device": "cuda", "targets": ["judol_promo", "judol_diskusi", "judol_partisipasi"],
  "thresholds": { "judol_promo": 0.11, "judol_diskusi": 0.92, "judol_partisipasi": 0.68 },
  "usable": { "judol_promo": true, "judol_diskusi": false, "judol_partisipasi": true },
  "metrics": { "judol_promo": { "precision": 0.708, "recall": 0.708, "f1": 0.708, "sebenarnya": 113 } } }
```

### `POST /predict`

Isi: `{ "texts": ["komentar 1", "komentar 2"] }`, 1 sampai 500 teks per permintaan, tiap teks dipotong 2.000 karakter.

```json
{ "results": [
  { "scores": { "judol_promo": 0.9997, "judol_diskusi": 0.0036, "judol_partisipasi": 0.0108 },
    "flags":  { "judol_promo": true,   "judol_diskusi": false,  "judol_partisipasi": false } }
] }
```

Urutan hasil sama dengan urutan teks. `flags` bernilai true bila skor ≥ ambang di `thresholds`. Kesalahan masukan menjawab `400` dengan `{ "error": "..." }`.

Contoh dari kode TypeScript sisi server:

```ts
const response = await fetch("http://127.0.0.1:8765/predict", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ texts }),
  signal: AbortSignal.timeout(30_000),
});
const { results } = (await response.json()) as {
  results: { scores: Record<string, number>; flags: Record<string, boolean> }[];
};
```

Jangan memanggil layanan ini dari browser: ia sengaja tidak membuka CORS dan hanya di localhost.

## Suara Bahasa Indonesia (TTS) untuk alert donasi

Opsional. Bila folder `tts-model/` ada, server juga melayani `POST /tts` dengan isi `{ "text": "..." }` dan menjawab `audio/wav`
(16 kHz mono). Web JagaLive memakainya untuk membacakan donasi di overlay OBS; bila server mati, overlay memakai suara browser.

Unduh model sekali (sekitar 145 MB, dari huggingface.co):

```
.venvScriptspython.exe -c "from huggingface_hub import snapshot_download; snapshot_download('facebook/mms-tts-ind', local_dir='tts-model', allow_patterns=['*.json','*.safetensors'])"
```

- Model: [facebook/mms-tts-ind](https://huggingface.co/facebook/mms-tts-ind), lisensi **CC-BY-NC 4.0 (non-komersial)**. Untuk dijual perlu model lain.
- Sekitar 1,5–3 detik per kalimat di CPU. Kosakatanya tidak memuat semua digit, jadi angka diubah ke kata oleh web sebelum dikirim.
- Lokasi lain: `--tts-model` atau `JUDOL_TTS_DIR`. `GET /health` memuat `"tts": true/false`.

## Cara membaca hasilnya

| Label | Artinya | Presisi / recall di data uji | Layak otomatis |
|---|---|---|---|
| `judol_promo` | Mempromosikan situs atau permainan judi: nama situs, ajakan main, testimoni menang, hasil atau prediksi togel | 0,71 / 0,71 | ya |
| `judol_diskusi` | Membicarakan judi secara kritis, berita, atau korban. Bukan ajakan bermain | 0,75 / 0,81 | **tidak** |
| `judol_partisipasi` | Pesan peserta yang ikut berjudi atau membahas hasil taruhannya sendiri, terutama di chat togel | 0,93 / 0,31 | ya, recall rendah |

Data uji: 4.387 pesan (113 promo, 132 diskusi, 45 partisipasi). Jumlah positif kecil, jadi selisih beberapa poin belum tentu nyata.

## Yang perlu diperhatikan sebelum dipakai untuk menghapus pesan

- **Ini tebakan, bukan keputusan.** Untuk tindakan otomatis (hapus, timeout, ban), jangan memakai satu skor sendirian.
- **Ambang promo rendah (0,11)** dipilih supaya recall naik. Akibatnya teks biasa tentang judi ikut tertandai (mis. "hk lotto brapa bang").
  Untuk menghapus pesan, naikkan ambangnya sendiri (skor ≥ 0,9 hampir selalu iklan sungguhan) atau gabungkan dengan aturan di `packages/detection`.
- **Diskusi belum layak otomatis**: tidak ada ambang yang mencapai presisi 0,80 pada data validasi. Baca sebagai skor.
- **Chat livestream lemah.** Dilatih pada komentar teks. Di data uji, promo pada chat YouTube live terdeteksi 0 dari 29 dan pada TikTok live 0 dari 3.
  Padahal JagaLive memoderasi live chat, jadi uji dulu pada chat langsung sebelum dipercaya.
- **Contoh promo didominasi beberapa kampanye iklan yang sama** (mis. Garuda Hoki, Pulau777, Berkah99, PSTOTO99). Merek judol baru bisa lolos.
- Transformer ini tidak jelas lebih baik daripada baseline TF-IDF untuk promo (F1 0,71 vs 0,70).
- Kecepatan: sekitar 190 teks per detik di GPU laptop kecil (GTX 1650), tiga permintaan 500 teks selesai dalam 7 detik.

## Asal model

Dilatih dengan `Social-Mesh/kaggle/train_judol.py` pada `data/export/judol-train/` (33.331 baris latih). Angka di atas ada di `model/config.json`.
Teks dinormalkan sebelum dinilai: NFKC (membuka huruf hias seperti 𝐆𝐀𝐉𝐀𝐇𝟏𝟑𝟖), URL diganti `<url>`, @mention diganti `@user`.

## Hugging Face Space (online)

`space/Dockerfile` dan `space/README.md` menjalankan layanan ini di Space Docker CPU (port 7860, `JUDOL_HOST=0.0.0.0`).
Isi Space: `server.py`, `model/`, `tts-model/`, plus kedua berkas di `space/` di akar Space. Buat Space-nya **private**;
web memanggilnya dengan `JUDOL_ML_URL=https://<user>-<space>.hf.space` dan `JUDOL_ML_TOKEN=<token Read>`.
Space gratis tidur setelah ±48 jam tanpa akses; buka `/health` sekali sebelum demo supaya bangun.
Catatan: Hugging Face kini mensyaratkan langganan PRO untuk Space Docker, jadi saat ini dipakai Cloudflare Tunnel (di bawah).

## Online lewat Cloudflare Tunnel (dipakai jagalive.qurne.com)

Model berjalan di laptop dan dibuka ke internet di `https://model-jagalive.qurne.com` lewat tunnel `jagalive-model`
(config `~/.cloudflared/jagalive-model.yml`). Setiap permintaan wajib membawa `Authorization: Bearer <JUDOL_TOKEN>`;
token disimpan di `.env.tunnel` (tidak masuk Git). Di Vercel: `JUDOL_ML_URL=https://model-jagalive.qurne.com` dan
`JUDOL_ML_TOKEN=<token yang sama>`. Nyalakan keduanya dengan `jalan-tunnel.ps1`. Bila laptop mati, web otomatis
memakai penilai bawaan, jadi situs tetap berjalan.
