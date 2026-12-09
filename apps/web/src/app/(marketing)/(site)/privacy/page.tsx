import type { Metadata } from "next";

import { PageHeader } from "@/components/marketing/cyber";
import { Mdx } from "@/components/mdx";

export const metadata: Metadata = { title: "Kebijakan Privasi" };

const source = `
*Terakhir diperbarui: Oktober 2026. Dokumen contoh untuk keperluan tugas kuliah.*

## Data yang kami proses

- **Akun**: nama, email, dan foto profil dari akun Google yang kamu gunakan untuk masuk.
- **Channel**: ID, nama, dan thumbnail channel YouTube yang kamu pilih.
- **Log moderasi**: hanya pesan live chat yang ditindak atau ditandai, beserta nama tampilan penulis, alasan deteksi, dan waktu.
- **Pemakaian**: jumlah jam live yang dimoderasi untuk menghitung kuota paket.
- **Donasi** (bila kreator mengaktifkan halaman donasi): nama, email opsional, nominal, dan pesan donatur, disimpan untuk kreator penerima. Pesan dan nama diperiksa otomatis agar promosi judi tidak tampil di layar live.

## Yang tidak kami lakukan

- Kami **tidak pernah mengubah video atau pengaturan channel kamu**. Izin moderasi YouTube hanya dipakai untuk membaca live chat dan menindak spam, disimpan terenkripsi, dan bisa dicabut kapan saja.
- Kami tidak menyimpan pesan live chat yang tidak ditindak.
- Kami tidak menjual data ke pihak ketiga.

## Retensi

Log moderasi hanya ditampilkan dan bisa diekspor selama masa simpan paket: 7 hari (Free), 90 hari (Pro), 365 hari (Business).

## Hak kamu

Kamu dapat memutuskan koneksi channel kapan saja lewat **Channel & Bot → Putuskan channel**; izin YouTube dicabut di Google dan dihapus dari JagaLive. Kamu juga dapat meminta tim JagaLive menghapus akunmu beserta seluruh datanya.

## Kontak

Pertanyaan tentang privasi dapat disampaikan langsung ke tim pengembang JagaLive.
`;

export default function PrivacyPage() {
  return (
    <div className="container-marketing section-padding">
      <article className="mx-auto max-w-3xl">
        <PageHeader tag="Legal" title="Kebijakan Privasi" className="mb-8" />
        <Mdx source={source} />
      </article>
    </div>
  );
}
