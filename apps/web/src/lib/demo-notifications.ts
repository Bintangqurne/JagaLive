import type { HeaderNotification } from "@/components/layout/header-notifications";

// Sementara: notifikasi contoh untuk header dashboard (diganti data nyata di fase berikutnya).
export const PLACEHOLDER_CREATOR_NOTIFICATIONS: HeaderNotification[] = [
  {
    id: "n1",
    title: "Ringkasan sesi tersedia",
    description: "Live terakhirmu selesai: 18 spam judol dihapus, 2 akun di-ban.",
    time: "1 jam lalu",
    read: false,
  },
  {
    id: "n2",
    title: "Pola judol baru ditambahkan",
    description: "Kami menambahkan 6 pola baru untuk varian “gacor” bertulisan fancy.",
    time: "Kemarin",
    read: false,
  },
  {
    id: "n3",
    title: "Sisa kuota live 91%",
    description: "Kamu baru memakai 8,5 dari 100 jam kuota bulan ini.",
    time: "2 hari lalu",
    read: true,
  },
];
