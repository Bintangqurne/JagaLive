"use client";

import { LogOut, Settings2 } from "lucide-react";
import Link from "next/link";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useSidebar } from "@/components/ui/sidebar";
import { logout } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";

export interface ShellUser {
  name: string;
  email: string;
  avatar?: string | null;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

const iconButton =
  "text-muted-foreground hover:text-foreground hover:bg-sidebar-accent focus-visible:ring-sidebar-ring inline-flex size-8 shrink-0 items-center justify-center rounded-md outline-none focus-visible:ring-2";

/** Kaki sidebar: identitas akun dengan tombol pengaturan dan keluar yang langsung terlihat. */
export function SidebarAccount({ user, isAdmin }: { user: ShellUser; isAdmin: boolean }) {
  const { state, isMobile, setOpenMobile } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;

  return (
    <div className={cn("border-sidebar-border flex items-center gap-2 border-t pt-3", collapsed && "flex-col")}>
      {!collapsed && (
        <>
          <Avatar className="ring-primary/40 size-8 rounded-md ring-1">
            <AvatarImage src={user.avatar ?? undefined} alt="" referrerPolicy="no-referrer" />
            <AvatarFallback className="rounded-md font-mono text-xs">{initials(user.name)}</AvatarFallback>
          </Avatar>
          <div className="grid min-w-0 flex-1 leading-tight">
            <span className="truncate text-sm font-semibold">{user.name}</span>
            <span className="text-muted-foreground truncate text-xs">{user.email}</span>
          </div>
        </>
      )}
      {!isAdmin && (
        <Link href="/dashboard/settings/channel" onClick={() => setOpenMobile(false)} className={iconButton} aria-label="Channel & Bot" title="Channel & Bot">
          <Settings2 className="size-4" aria-hidden="true" />
        </Link>
      )}
      <form action={logout}>
        <button type="submit" className={cn(iconButton, "hover:text-destructive cursor-pointer")} aria-label="Keluar" title="Keluar">
          <LogOut className="size-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
