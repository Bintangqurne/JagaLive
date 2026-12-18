"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ReactNode } from "react";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";

import { Badge } from "../ui/badge";
import { type NavGroup, NavItem } from "./types";

export function NavGroup({ title, items }: NavGroup) {
  const { setOpenMobile, state, isMobile } = useSidebar();
  const pathname = usePathname();
  // Sidebar ringkas (ikon saja) menyembunyikan submenu, jadi submenu dibuka sebagai dropdown di samping ikon.
  const collapsed = state === "collapsed" && !isMobile;
  return (
    <SidebarGroup>
      <SidebarGroupLabel className="text-sidebar-foreground/55 gap-2 text-[11px] font-semibold tracking-[0.14em] uppercase">
        <span aria-hidden="true" className="bg-primary h-3.5 w-1 shrink-0 rounded-full shadow-[0_0_8px_var(--primary)]" />
        <span className="shrink-0">{title}</span>
        <span aria-hidden="true" className="from-sidebar-border h-px flex-1 bg-gradient-to-r to-transparent" />
      </SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item) => {
          if (!item.items) {
            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  asChild
                  isActive={checkIsActive(pathname, item, true)}
                  tooltip={item.title}
                  className={ACTIVE_BAR}
                >
                  <Link href={item.url} onClick={() => setOpenMobile(false)}>
                    {item.icon && <item.icon />}
                    <span>{item.title}</span>
                    {item.badge && <NavBadge>{item.badge}</NavBadge>}
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          }
          if (collapsed) {
            return (
              <SidebarMenuItem key={item.title}>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <SidebarMenuButton tooltip={item.title} isActive={checkIsActive(pathname, item)} className={ACTIVE_BAR}>
                      {item.icon && <item.icon />}
                      <span>{item.title}</span>
                      <ChevronRight className="ml-auto" />
                    </SidebarMenuButton>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent side="right" align="start" sideOffset={4}>
                    <DropdownMenuLabel>{item.title}</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {item.items.map((subItem) => (
                      <DropdownMenuItem key={subItem.title} asChild>
                        <Link href={subItem.url} className={checkIsActive(pathname, subItem) ? "bg-secondary" : ""}>
                          {subItem.icon && <subItem.icon />}
                          <span>{subItem.title}</span>
                        </Link>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </SidebarMenuItem>
            );
          }
          return (
            <Collapsible
              key={item.title}
              asChild
              defaultOpen={checkIsActive(pathname, item, true)}
              className="group/collapsible"
            >
              <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                  <SidebarMenuButton tooltip={item.title}>
                    {item.icon && <item.icon />}
                    <span>{item.title}</span>
                    {item.badge && <NavBadge>{item.badge}</NavBadge>}
                    <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                  </SidebarMenuButton>
                </CollapsibleTrigger>
                <CollapsibleContent className="CollapsibleContent">
                  <SidebarMenuSub>
                    {item.items.map((subItem) => (
                      <SidebarMenuSubItem key={subItem.title}>
                        <SidebarMenuSubButton
                          asChild
                          isActive={checkIsActive(pathname, subItem)}
                        >
                          <Link
                            href={subItem.url}
                            onClick={() => setOpenMobile(false)}
                          >
                            {subItem.icon && <subItem.icon />}
                            <span>{subItem.title}</span>
                            {subItem.badge && (
                              <NavBadge>{subItem.badge}</NavBadge>
                            )}
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    ))}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </SidebarMenuItem>
            </Collapsible>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
}

// Penanda menu aktif: garis aksen bercahaya di tepi kiri.
const ACTIVE_BAR =
  "relative data-[active=true]:before:bg-primary data-[active=true]:before:absolute data-[active=true]:before:inset-y-1.5 data-[active=true]:before:left-0 data-[active=true]:before:w-0.5 data-[active=true]:before:shadow-[0_0_8px_var(--primary)]";

const NavBadge = ({ children }: { children: ReactNode }) => (
  <Badge className="rounded-sm px-1.5 py-0 font-mono text-[10px] tracking-wider uppercase">{children}</Badge>
);

function checkIsActive(href: string, item: NavItem, mainNav = false): boolean {
  const currentPath = normalizePath(href);

  if (item.items) {
    return item.items.some((subItem) => checkIsActive(currentPath, subItem));
  }

  const itemPath = normalizePath(item.url);
  if (currentPath === itemPath) {
    return true;
  }

  // Halaman utama area ("/dashboard", "/admin") hanya aktif bila alamatnya persis; selain itu ia selalu tampak aktif.
  const isAreaHome = itemPath.split("/").length <= 2;
  return mainNav && !isAreaHome && currentPath.startsWith(`${itemPath}/`);
}

function normalizePath(url: string): string {
  const path = url.split("?")[0] ?? url;
  return path.replace(/\/$/, "") || "/";
}
