"use client";

import * as React from "react";

import { NavGroup } from "@/components/layout/nav-group";
import { SidebarAccount, type ShellUser } from "@/components/layout/sidebar-account";
import { SidebarBrand } from "@/components/layout/sidebar-brand";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { navByVariant, type ShellVariant } from "@/data/nav";
import { cn } from "@/lib/utils";

export interface ShellTeam {
  name: string;
  plan: string;
}

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  area: ShellVariant;
  user: ShellUser;
  /** Isi panel status di kepala sidebar (kreator: channel miliknya; admin: panel). */
  teams: ShellTeam[];
}

/** Sidebar JagaLive: logo + panel status channel, grup navigasi, lalu akun dengan tombol keluar. */
export function AppSidebar({ area, user, teams, ...props }: AppSidebarProps) {
  // false saat render server/hidrasi, true setelah di klien. Mencegah mismatch hidrasi sidebar.
  const isMounted = React.useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
  const { state } = useSidebar();

  if (!isMounted) {
    return (
      <div
        aria-hidden="true"
        className={cn(
          "hidden h-svh shrink-0 bg-transparent md:block",
          state === "collapsed" ? "w-(--sidebar-width-icon)" : "w-(--sidebar-width)",
        )}
      />
    );
  }

  return (
    <div className="relative">
      <Sidebar collapsible="icon" {...props}>
        <SidebarHeader>
          <SidebarBrand
            name={teams[0]?.name ?? "Belum ada channel"}
            plan={teams[0]?.plan ?? ""}
            more={Math.max(0, teams.length - 1)}
            label={area === "admin" ? "Mode admin" : "Channel aktif"}
            href={area === "admin" ? "/admin" : "/dashboard"}
          />
        </SidebarHeader>
        <SidebarContent>
          {navByVariant[area].map((group) => (
            <NavGroup key={group.title} {...group} />
          ))}
        </SidebarContent>
        <SidebarFooter>
          <SidebarAccount user={user} isAdmin={area === "admin"} />
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
    </div>
  );
}
