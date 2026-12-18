"use client";

import { Search } from "lucide-react";
import { usePathname } from "next/navigation";

import { useSearch } from "@/components/layout/command-menu";
import { HeaderNotifications, type HeaderNotification } from "@/components/layout/header-notifications";
import { HeaderThemeControls } from "@/components/layout/header-theme-controls";
import { ThemePresetSelector } from "@/components/theme-preset-selector";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { titleForPath, type ShellVariant } from "@/data/nav";
import { PRODUCT_NAME } from "@jagalive/shared";

interface HeaderProps {
  area: ShellVariant;
  notifications: HeaderNotification[];
}

// Struktur header mengikuti template shadcn-admin: judul halaman, tombol ⌘K, notifikasi, kontrol tema.
export function Header({ area, notifications }: HeaderProps) {
  const pathname = usePathname();
  const title = titleForPath(area, pathname, PRODUCT_NAME);
  const searchAriaLabel = `Buka palet perintah (${title})`;
  const { setOpen: setCommandOpen } = useSearch();

  return (
    <header data-slot="app-header" className="bg-background grid w-full min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b px-4 py-4 sm:gap-3 sm:px-6">
      <SidebarTrigger className="size-8 shrink-0" />
      <div className="min-w-0">
        <h1 className="truncate text-base font-medium">{title}</h1>
      </div>

      <div className="flex min-w-0 shrink-0 items-center gap-2">
        <Button
          type="button"
          variant="outline"
          className="text-muted-foreground hover:text-foreground flex h-9 w-9 shrink-0 items-center justify-center gap-0 p-0 sm:w-auto sm:gap-2 sm:px-2.5"
          onClick={() => setCommandOpen(true)}
          aria-label={searchAriaLabel}
          aria-keyshortcuts="Meta+K Control+K"
        >
          <Search className="size-4 shrink-0" aria-hidden="true" />
          <kbd className="bg-muted text-muted-foreground pointer-events-none hidden rounded-md border px-1.5 py-0.5 text-[10px] font-medium sm:inline-flex">
            Ctrl K
          </kbd>
        </Button>
        <div className="flex shrink-0 items-center gap-2">
          <HeaderNotifications
            // Kunci mengikuti isi/status baca dari server, sehingga keadaan lokal ikut diperbarui saat navigasi.
            key={notifications.map((n) => `${n.id}:${n.read ? 1 : 0}`).join("|")}
            initial={notifications}
          />
          <HeaderThemeControls className="hidden sm:flex" />
          {/* Di HP cukup ikon palet; terang/gelap tersedia lewat palet perintah (tombol cari). */}
          <ThemePresetSelector compact triggerId="header-theme-preset-trigger-mobile" className="border-input size-9 rounded-lg border sm:hidden" />
        </div>
      </div>
    </header>
  );
}
