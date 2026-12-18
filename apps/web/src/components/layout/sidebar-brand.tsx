"use client";

import Link from "next/link";

import { Logo, LogoMark } from "@/components/brand/logo";
import { HudCorners, HudLabel } from "@/components/dashboard/hud";
import { useSidebar } from "@/components/ui/sidebar";

interface SidebarBrandProps {
  /** Baris utama panel status (kreator: nama channel; admin: "Panel Admin"). */
  name: string;
  /** Baris kedua (kreator: paket; admin: peran). */
  plan: string;
  /** Jumlah channel lain milik kreator, ditampilkan sebagai "+n channel". */
  more?: number;
  label: string;
  href: string;
}

/** Kepala sidebar JagaLive: logo, lalu panel status channel/paket bergaya HUD. */
export function SidebarBrand({ name, plan, more = 0, label, href }: SidebarBrandProps) {
  const { state, isMobile, setOpenMobile } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;

  return (
    <div className="flex flex-col gap-3 pt-1">
      <Link
        href={href}
        onClick={() => setOpenMobile(false)}
        aria-label="JagaLive, ke halaman utama"
        className="focus-visible:ring-sidebar-ring flex h-9 items-center rounded-md px-1 outline-none focus-visible:ring-2"
      >
        {collapsed ? <LogoMark className="size-7" /> : <Logo noLink iconClassName="h-7" />}
      </Link>
      {!collapsed && (
        <div className="border-sidebar-border bg-sidebar-accent/40 relative border px-3 py-2.5">
          <HudCorners />
          <HudLabel className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-emerald-500 shadow-[0_0_6px] shadow-emerald-500" aria-hidden="true" />
            {label}
          </HudLabel>
          <p className="mt-1 truncate text-sm font-semibold">{name}</p>
          <p className="text-primary flex items-center justify-between gap-2 font-mono text-[11px] tracking-wider uppercase">
            <span className="truncate">{plan}</span>
            {more > 0 && <span className="text-muted-foreground shrink-0 normal-case">+{more} channel</span>}
          </p>
        </div>
      )}
    </div>
  );
}
