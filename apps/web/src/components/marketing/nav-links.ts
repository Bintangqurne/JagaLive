import { Radio, ScanSearch, ShieldCheck } from 'lucide-react';

// Data navigasi marketing; modul netral agar bisa dipakai server component (footer) maupun client (navbar).
export const NAV_LINKS = [
  {
    label: 'Produk',
    href: '/#fitur',
    subitems: [
      {
        label: 'Deteksi Anti-Judol',
        href: '/#fitur',
        description: 'Menangkap judol yang disamarkan: leetspeak, huruf fancy, tautan tersembunyi.',
        icon: ShieldCheck,
      },
      {
        label: 'Live Monitor',
        href: '/#cara-kerja',
        description: 'Pantau live chat real-time dan hapus spam otomatis, dari laptop maupun HP.',
        icon: Radio,
      },
      {
        label: 'Cek Video YouTube',
        href: '/cek',
        description: 'Periksa spam judol dan indikasi buzzer di komentar video YouTube mana pun. Gratis setelah masuk.',
        icon: ScanSearch,
      },
    ],
  },
  { label: 'Cara Kerja', href: '/#cara-kerja' },
  { label: 'Cek Video', href: '/cek' },
  { label: 'Harga', href: '/pricing' },
  { label: 'Docs', href: '/docs' },
  { label: 'Changelog', href: '/changelog' },
];
