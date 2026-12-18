"use client";

import { ArrowRight, Laptop, Moon, Palette, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import * as React from "react";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { ScrollArea } from "@/components/ui/scroll-area";
import { navByVariant, type ShellVariant } from "@/data/nav";
import { changeThemeWithTransition, setThemePreset, THEME_PRESETS } from "@/lib/theme";

interface SearchContextType {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

const SearchContext = React.createContext<SearchContextType>({
  open: false,
  setOpen: () => undefined,
});

export const useSearch = () => React.useContext(SearchContext);

/** Palet perintah (⌘K / Ctrl+K) untuk navigasi cepat dan ganti tema. */
export function CommandProvider({ area, children }: { area: ShellVariant; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const router = useRouter();
  const { setTheme } = useTheme();

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((value) => !value);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const run = (command: () => unknown) => {
    setOpen(false);
    command();
  };

  return (
    <SearchContext.Provider value={{ open, setOpen }}>
      {children}
      <CommandDialog modal open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Ketik perintah atau cari halaman…" />
        <CommandList>
          <ScrollArea type="hover" className="h-72 pr-1">
            <CommandEmpty>Tidak ada hasil.</CommandEmpty>
            {navByVariant[area].map((group) => (
              <CommandGroup key={group.title} heading={group.title}>
                {group.items.flatMap((item) =>
                  (item.url ? [{ title: item.title, url: item.url }] : (item.items ?? []).map((sub) => ({ title: `${item.title} › ${sub.title}`, url: sub.url }))).map(
                    (link) => (
                      <CommandItem key={link.url} value={link.title} onSelect={() => run(() => router.push(link.url))}>
                        <ArrowRight className="text-muted-foreground/80 mr-2 size-3" />
                        {link.title}
                      </CommandItem>
                    ),
                  ),
                )}
              </CommandGroup>
            ))}
            <CommandSeparator />
            <CommandGroup heading="Tema">
              <CommandItem onSelect={() => run(() => setTheme("light"))}>
                <Sun /> <span>Terang</span>
              </CommandItem>
              <CommandItem onSelect={() => run(() => setTheme("dark"))}>
                <Moon /> <span>Gelap</span>
              </CommandItem>
              <CommandItem onSelect={() => run(() => setTheme("system"))}>
                <Laptop /> <span>Ikuti sistem</span>
              </CommandItem>
              {THEME_PRESETS.map((p) => (
                <CommandItem key={p.id} value={`Tema ${p.label}`} onSelect={() => run(() => changeThemeWithTransition(() => setThemePreset(p.id)))}>
                  <Palette /> <span>Tema {p.label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </ScrollArea>
        </CommandList>
      </CommandDialog>
    </SearchContext.Provider>
  );
}
