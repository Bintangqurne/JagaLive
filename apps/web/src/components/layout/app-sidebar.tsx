"use client";

import * as React from "react";

import { LogoMark } from "@/components/brand/logo";
import { NavGroup } from "@/components/layout/nav-group";
import { NavUser, type ShellUser } from "@/components/layout/nav-user";
import { TeamSwitcher } from "@/components/layout/team-switcher";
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
  /** Daftar yang ditampilkan di pemilih bagian atas sidebar (kreator: channel; admin: panel). */
  teams: ShellTeam[];
}

// Struktur sidebar mengikuti template shadcn-admin: TeamSwitcher, grup navigasi, NavUser.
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
          <TeamSwitcher teams={teams.map((team) => ({ ...team, logo: LogoMark }))} />
        </SidebarHeader>
        <SidebarContent>
          {navByVariant[area].map((group) => (
            <NavGroup key={group.title} {...group} />
          ))}
        </SidebarContent>
        <SidebarFooter>
          <NavUser user={user} isAdmin={area === "admin"} />
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
    </div>
  );
}
