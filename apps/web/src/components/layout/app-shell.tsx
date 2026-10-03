import { cookies } from "next/headers";

import { AppSidebar, type ShellTeam } from "@/components/layout/app-sidebar";
import { CommandProvider } from "@/components/layout/command-menu";
import { Header } from "@/components/layout/header";
import type { HeaderNotification } from "@/components/layout/header-notifications";
import type { ShellUser } from "@/components/layout/nav-user";
import { SidebarProvider } from "@/components/ui/sidebar";
import type { ShellVariant } from "@/data/nav";
import { cn } from "@/lib/utils";

interface AppShellProps {
  area: ShellVariant;
  user: ShellUser;
  teams: ShellTeam[];
  notifications?: HeaderNotification[];
  children: React.ReactNode;
}

/**
 * Kerangka dashboard (sidebar + header) yang dipakai kreator dan admin.
 * Struktur kelas mengikuti `(admin)/layout.tsx` milik template shadcn-admin.
 */
export async function AppShell({ area, user, teams, notifications = [], children }: AppShellProps) {
  const cookieStore = await cookies();
  // Cookie `sidebar_state` bernilai "true"/"false"; bila belum ada, sidebar terbuka.
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";

  return (
    <div className="border-grid flex flex-1 flex-col">
      <SidebarProvider defaultOpen={defaultOpen}>
        <CommandProvider area={area}>
          <AppSidebar area={area} user={user} teams={teams} />
          <div
            id="content"
            className={cn(
              "flex h-full w-full min-w-0 flex-col",
              "has-[div[data-layout=fixed]]:h-svh",
              "group-data-[scroll-locked=1]/body:h-full",
              "has-[data-layout=fixed]:group-data-[scroll-locked=1]/body:h-svh",
            )}
          >
            <Header area={area} notifications={notifications} />
            <main className="flex-1 p-4 sm:p-6">{children}</main>
          </div>
        </CommandProvider>
      </SidebarProvider>
    </div>
  );
}
