# @jagalive/detection

Engine deteksi spam judi online untuk live chat. TypeScript murni, tanpa I/O, dengan unit test (Vitest).

```ts
import { analyze } from "@jagalive/detection";

analyze("G4C0R b4ng s1t3 s10t m4xw1n", { sensitivity: "NORMAL" });
// → { isSpam: true, score: 0.99, layer: "KEYWORD", matchedRule: "maxwin", normalized: "...", signals: [...] }
```

## Alur

1. **Normalisasi** (`normalize.ts`): satu pesan menjadi beberapa varian:
   - `plain`: NFKC + huruf kecil.
   - `decoded`: homoglyph/fancy dilipat ke ASCII (fullwidth, huruf matematis, small caps, Cyrillic/Greek, huruf kotak/lingkaran), leetspeak dibalik (`4→a 3→e 0→o 5→s 7→t @→a $→s`), huruf terpisah digabung (`g.a.c.o.r`), tautan tersamar dipulihkan (`[dot]`, `(.)`, `bit . ly`), huruf berulang dipadatkan (`gacoooor`).
   - `decoded-l` dan `decoded-mixed`: angka `1` ambigu (`i` atau `l`), jadi tersedia varian `1→l` dan varian yang memilih per kata memakai leksikon kata kunci (`s1tus s10t` → `situs slot`).
   - Angka dengan satuan (`50jt`, `10rb`) dan runtun angka panjang (`naga303`, `x500`) tidak dianggap leetspeak.
2. **Whitelist**: user whitelist dilewati. Frasa whitelist (channel dan aturan ALLOW global) **dipotong dari teks** sebelum pencocokan, bukan melewati seluruh pesan, sehingga "slot inventory gacor maxwin" tetap tertangkap.
3. **Kata kunci + regex + tautan/domain**: aturan global (`DEFAULT_GLOBAL_RULES`, sumber yang sama dengan seed DB) ditambah blacklist channel (kekuatan 0,95).
   - Kata ≤4 huruf harus berupa token utuh (boleh diikuti angka: `slot88`).
   - Kata 5–6 huruf boleh berada di gabungan, asalkan sisa hurufnya angka atau ≥4 huruf (`slotgacor` cocok, `bandara` bukan `bandar`).
   - Kata ≥7 huruf dicocokkan pada teks tanpa spasi.
4. **Skor**: sinyal digabung dengan noisy-OR, `1 − Π(1 − kekuatan)`. Sinyal bawaan: tautan umum (0,3), penyamaran (0,2: pola yang baru terlihat setelah normalisasi), reputasi lintas channel (0,4–0,85; hanya menambah bobot bila pesan sudah punya sinyal lain).
5. **Ambang** sesuai sensitivitas: RELAXED 0,85 · NORMAL 0,65 · STRICT 0,45.
6. **Hook AI** (`analyzeWithClassifier`): antarmuka `Classifier` untuk model ML opsional (paket Pro). Kegagalan model jatuh kembali ke hasil aturan.

Kata ambigu ("slot", "wd", "gacor") sengaja berbobot ringan: sendirian tidak melewati ambang NORMAL, tetapi bergabung dengan sinyal lain atau pada sensitivitas STRICT akan menjaring.

## Batasan yang diketahui

- Singkatan tanpa vokal (`sltt gcr mxwn`) dan kata kunci yang menempel pada kata lain ("dewa-slot" untuk kata ≤4 huruf) tidak tertangkap; menangkapnya akan menaikkan risiko salah hapus.
- Pola `ALLOW` yang terlalu lebar bisa melonggarkan deteksi; gunakan frasa spesifik.
- Pembatas laju dan penyimpanan hasil bukan tanggung jawab paket ini.

## Uji

```bash
npm test -w packages/detection
```

`src/corpus.ts` memuat 50 pesan spam tersamar dan 32 pesan wajar (termasuk "slot inventory") yang diuji di sensitivitas NORMAL.
