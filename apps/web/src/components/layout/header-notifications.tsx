"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { markNotificationsSeen } from "@/lib/notifications-actions";
import { cn } from "@/lib/utils";

export interface HeaderNotification {
  id: string;
  title: string;
  description: string;
  time: string;
  read: boolean;
  /** Halaman tujuan saat notifikasi dipilih. */
  href?: string;
}

export function HeaderNotifications({ initial }: { initial: HeaderNotification[] }) {
  const [notifications, setNotifications] = React.useState(initial);
  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllRead = React.useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    void markNotificationsSeen();
  }, []);

  return (
    <DropdownMenu
      modal={false}
      onOpenChange={(open) => {
        // Notifikasi dianggap sudah dilihat begitu menu ditutup.
        if (!open && unreadCount > 0) markAllRead();
      }}
    >
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="relative size-9"
          aria-label={unreadCount ? `Notifikasi, ${unreadCount} belum dibaca` : "Notifikasi"}
          data-testid="notification-bell"
        >
          <Bell className="size-4" aria-hidden="true" />
          {unreadCount > 0 ? (
            <span
              data-testid="notification-badge"
              className="bg-destructive text-destructive-foreground absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-medium tabular-nums"
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-80 max-w-[calc(100vw-2rem)] p-0" align="end">
        <DropdownMenuLabel className="px-3 py-2 text-sm font-normal">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">Notifikasi</span>
            {unreadCount > 0 ? (
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground text-xs font-medium underline-offset-4 hover:underline"
                onClick={(e) => {
                  e.preventDefault();
                  markAllRead();
                }}
              >
                Tandai semua dibaca
              </button>
            ) : null}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {notifications.length === 0 ? (
          <p className="text-muted-foreground px-3 py-6 text-center text-sm" data-testid="notification-empty">
            Belum ada notifikasi.
          </p>
        ) : (
          <ScrollArea className="h-[min(320px,50vh)]">
            <div className="flex flex-col py-1" data-testid="notification-list">
              {notifications.map((n) => {
                const body = (
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className={cn("text-sm leading-tight", !n.read && "font-semibold")}>{n.title}</p>
                      <span className="text-muted-foreground shrink-0 text-[10px] whitespace-nowrap">{n.time}</span>
                    </div>
                    <p className="text-muted-foreground line-clamp-2 text-xs leading-snug">{n.description}</p>
                  </div>
                );
                const className = cn("focus:bg-accent cursor-pointer items-start rounded-none px-3 py-2.5", !n.read && "bg-accent/40");
                return n.href ? (
                  <DropdownMenuItem key={n.id} asChild className={className}>
                    <Link href={n.href}>{body}</Link>
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem key={n.id} className={className}>
                    {body}
                  </DropdownMenuItem>
                );
              })}
            </div>
          </ScrollArea>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
