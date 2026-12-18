"use client";

import { Check, ChevronDown, Palette } from "lucide-react";
import { useTheme } from "next-themes";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  changeThemeWithTransition,
  DEFAULT_THEME_PRESET,
  getThemePreset,
  setThemePreset,
  subscribeThemePreset,
  THEME_PRESETS,
  type ThemePresetId,
} from "@/lib/theme";
import { cn } from "@/lib/utils";

const noopSubscribe = () => () => {};

/** Kotak pratinjau mini: latar, panel, dan dua warna aksen preset. */
function PresetPreview({ colors, className }: { colors: readonly string[]; className?: string }) {
  return (
    <span
      className={cn("grid size-9 shrink-0 grid-cols-2 overflow-hidden rounded-md border border-black/15", className)}
      style={{ background: colors[0] }}
      aria-hidden
    >
      <span className="m-[3px] rounded-[2px]" style={{ background: colors[1] }} />
      <span className="m-[3px] rounded-full" style={{ background: colors[2] }} />
      <span className="m-[3px] rounded-full" style={{ background: colors[3] }} />
      <span className="m-[3px] rounded-[2px]" style={{ background: colors[1] }} />
    </span>
  );
}

/**
 * Pilihan preset tema (Cyberpunk, Midnight, Neo Brutalism). Dipakai di header dashboard dan navbar landing page.
 * `compact` hanya menampilkan ikon palet (untuk navbar landing).
 */
export function ThemePresetSelector({
  className,
  contentClassName,
  align = "end",
  compact = false,
  triggerId,
}: {
  className?: string;
  contentClassName?: string;
  align?: "start" | "center" | "end";
  compact?: boolean;
  triggerId?: string;
}) {
  const { resolvedTheme } = useTheme();
  const preset = React.useSyncExternalStore(subscribeThemePreset, getThemePreset, () => DEFAULT_THEME_PRESET);
  // Sebelum terpasang di browser, mode belum diketahui: anggap gelap supaya HTML server = klien.
  const mounted = React.useSyncExternalStore(noopSubscribe, () => true, () => false);
  const mode = mounted && resolvedTheme === "light" ? "light" : "dark";
  const trigger = React.useRef<HTMLButtonElement>(null);
  const active = THEME_PRESETS.find((p) => p.id === preset) ?? THEME_PRESETS[0];

  function choose(id: ThemePresetId) {
    if (id === preset) return;
    const rect = trigger.current?.getBoundingClientRect();
    changeThemeWithTransition(
      () => setThemePreset(id),
      rect ? { x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 } : undefined,
    );
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        {compact ? (
          <Button
            ref={trigger}
            {...(triggerId ? { id: triggerId } : {})}
            variant="ghost"
            size="icon"
            className={cn("text-muted-foreground hover:text-foreground", className)}
            aria-label="Pilih tema"
          >
            <Palette className="size-[18px]" />
          </Button>
        ) : (
          <Button
            ref={trigger}
            {...(triggerId ? { id: triggerId } : {})}
            variant="outline"
            size="sm"
            className={cn("h-9 min-w-0 shrink gap-2 rounded-lg px-2 font-normal", className)}
            aria-label="Pilih tema"
          >
            <PresetPreview colors={active[mode]} className="size-6 rounded" />
            <span className="hidden max-w-[9rem] truncate text-sm sm:block">{active.label}</span>
            <ChevronDown className="text-muted-foreground size-4 shrink-0 opacity-70" />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} sideOffset={8} className={cn("w-72 p-1.5", contentClassName)}>
        <DropdownMenuLabel className="text-muted-foreground px-2 pt-1 pb-1.5 text-[11px] font-medium tracking-wider uppercase">
          Tema
        </DropdownMenuLabel>
        {THEME_PRESETS.map((p) => (
          <DropdownMenuItem key={p.id} onSelect={() => choose(p.id)} className="gap-3 px-2 py-2">
            <PresetPreview colors={p[mode]} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{p.label}</span>
              <span className="text-muted-foreground block truncate text-xs">{p.description}</span>
            </span>
            {p.id === preset ? <Check className="text-primary size-4 shrink-0" /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
