import {
  BarChart3,
  CreditCard,
  Heart,
  History,
  LayoutDashboard,
  MessageSquareWarning,
  Package,
  PlugZap,
  Radio,
  Receipt,
  ScanSearch,
  ScrollText,
  Server,
  ShieldAlert,
  SlidersHorizontal,
  Users,
  Wallet,
} from "lucide-react";

import type { NavGroup } from "@/components/layout/types";

export type ShellVariant = "creator" | "admin";

export const creatorNav: NavGroup[] = [
  {
    title: "Utama",
    items: [
      { title: "Ringkasan", url: "/dashboard", icon: LayoutDashboard },
      { title: "Live Monitor", url: "/dashboard/live", icon: Radio },
      { title: "Sesi Live", url: "/dashboard/sessions", icon: History },
      { title: "Log Moderasi", url: "/dashboard/logs", icon: ScrollText },
      { title: "Analitik", url: "/dashboard/analytics", icon: BarChart3 },
      {
        title: "Donasi",
        icon: Heart,
        items: [
          { title: "Donasi Masuk", url: "/dashboard/donations" },
          { title: "Halaman Donasi", url: "/dashboard/donations/settings" },
          { title: "Overlay & Tes OBS", url: "/dashboard/donations/overlay" },
          { title: "Saldo & Penarikan", url: "/dashboard/donations/payouts" },
        ],
      },
    ],
  },
  {
    title: "Pengaturan",
    items: [
      { title: "Filter Moderasi", url: "/dashboard/settings/moderation", icon: SlidersHorizontal },
      { title: "Channel & Bot", url: "/dashboard/settings/channel", icon: PlugZap },
      { title: "Billing", url: "/dashboard/billing", icon: CreditCard },
    ],
  },
  {
    title: "Alat",
    items: [
      { title: "Cek Video YouTube", url: "/dashboard/cek", icon: ScanSearch, badge: "Baru" },
      { title: "Pengaduan", url: "/dashboard/complaints", icon: MessageSquareWarning },
    ],
  },
];

export const adminNav: NavGroup[] = [
  {
    title: "Bisnis",
    items: [
      { title: "Ringkasan", url: "/admin", icon: LayoutDashboard },
      { title: "Pengguna", url: "/admin/users", icon: Users },
      { title: "Paket", url: "/admin/plans", icon: Package },
      { title: "Transaksi", url: "/admin/transactions", icon: Receipt },
      { title: "Penarikan", url: "/admin/payouts", icon: Wallet },
      { title: "Pengaduan", url: "/admin/complaints", icon: MessageSquareWarning },
    ],
  },
  {
    title: "Sistem",
    items: [
      { title: "Deteksi", url: "/admin/detection", icon: ShieldAlert },
      { title: "Status Sistem", url: "/admin/system", icon: Server },
      { title: "Cek Video YouTube", url: "/admin/cek", icon: ScanSearch },
    ],
  },
];

export const navByVariant: Record<ShellVariant, NavGroup[]> = {
  creator: creatorNav,
  admin: adminNav,
};

/** Judul halaman dari path (kecocokan terpanjang). */
export function titleForPath(variant: ShellVariant, pathname: string, fallback: string): string {
  let best: { url: string; title: string } | null = null;
  for (const group of navByVariant[variant]) {
    for (const item of group.items) {
      const candidates = item.items ?? [item as { url: string; title: string }];
      for (const c of candidates) {
        const matches = pathname === c.url || pathname.startsWith(`${c.url}/`);
        if (matches && (!best || c.url.length > best.url.length)) best = { url: c.url, title: c.title };
      }
    }
  }
  return best?.title ?? fallback;
}
