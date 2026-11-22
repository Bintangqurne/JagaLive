import type { Metadata } from "next";

import { PageHeader } from "@/components/marketing/cyber";
import { Mdx } from "@/components/mdx";

export const metadata: Metadata = { title: "Syarat & Ketentuan" };

const source = `
*Terakhir diperbarui: Oktober 2026. Dokumen contoh untuk keperluan tugas kuliah.*

## Layanan

JagaLive memantau live chat YouTube **hanya saat kamu sedang livestream** dan menghapus pesan yang terdeteksi sebagai promosi judi online. Layanan tidak mencakup komentar video biasa maupun Shorts.

## Tanggung jawab kamu

- Kamu pemilik atau pengelola sah channel yang kamu hubungkan.
- Kamu menunjuk @JagaLiveBot sebagai moderator atas kehendak sendiri dan bertanggung jawab atas pengaturan filter yang kamu pilih.
- Kamu mematuhi Ketentuan Layanan YouTube.

## Batasan

Deteksi otomatis tidak sempurna. Pesan wajar dapat terhapus dan sebagian spam dapat lolos. Gunakan Undo, whitelist, dan fitur laporan salah deteksi untuk memperbaiki hasilnya. Kami tidak bertanggung jawab atas kerugian tidak langsung akibat pesan yang salah dihapus atau terlewat.

## Paket dan pembayaran

Paket dibedakan berdasarkan kuota jam live per bulan. Pembayaran bersifat prabayar per periode. Saat periode berakhir tanpa perpanjangan, akunmu kembali ke paket Free.

## Penghentian

Kamu dapat berhenti kapan saja. Kami dapat menangguhkan akun yang menyalahgunakan layanan.
`;

export default function TermsPage() {
  return (
    <div className="container-marketing section-padding">
      <article className="mx-auto max-w-3xl">
        <PageHeader tag="Legal" title="Syarat & Ketentuan" className="mb-8" />
        <Mdx source={source} />
      </article>
    </div>
  );
}
