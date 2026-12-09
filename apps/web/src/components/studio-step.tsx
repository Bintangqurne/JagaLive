import { BOT_HANDLE } from "@jagalive/shared";
import { Check, MessageSquare, Plus, Search, Settings, Shield, Upload } from "lucide-react";

import { cn } from "@/lib/utils";

export type StudioStepId = "komunitas" | "cari" | "daftar";

const MENU = [
  { label: "Umum", icon: Settings },
  { label: "Default upload", icon: Upload },
  { label: "Komunitas", icon: MessageSquare },
];

/** Bingkai jendela pengaturan: menu di kiri, isi di kanan. */
function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-background flex aspect-[2/1] w-full overflow-hidden rounded-lg border text-[0.65rem] leading-tight" aria-hidden="true">
      <div className="bg-muted/50 flex w-[34%] flex-col gap-1 border-r p-2">
        <span className="text-muted-foreground mb-1 font-semibold">Pengaturan</span>
        {MENU.map(({ label, icon: Icon }) => (
          <span
            key={label}
            className={cn("flex items-center gap-1.5 rounded px-1.5 py-1", label === "Komunitas" ? "bg-primary/15 text-primary font-semibold" : "text-muted-foreground")}
          >
            <Icon className="size-3 shrink-0" />
            <span className="truncate">{label}</span>
          </span>
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-2.5">{children}</div>
    </div>
  );
}

const Person = ({ name, added = false }: { name: string; added?: boolean }) => (
  <span className={cn("flex items-center gap-1.5 rounded border px-1.5 py-1", added && "border-primary/50 bg-primary/10")}>
    <span className="bg-muted grid size-4 shrink-0 place-items-center rounded-full font-semibold">{name.replace("@", "")[0]}</span>
    <span className="truncate">{name}</span>
    {added ? <Check className="text-primary ml-auto size-3 shrink-0" /> : null}
  </span>
);

function Body({ step }: { step: StudioStepId }) {
  if (step === "komunitas") {
    return (
      <>
        <span className="font-semibold">Komunitas</span>
        <span className="border-primary/50 bg-primary/10 flex items-center justify-between rounded border px-2 py-1.5">
          <span className="flex items-center gap-1.5">
            <Shield className="text-primary size-3" /> Moderator
          </span>
          <span className="bg-primary text-primary-foreground flex items-center gap-0.5 rounded px-1.5 py-0.5">
            <Plus className="size-2.5" /> Tambahkan
          </span>
        </span>
        <span className="text-muted-foreground rounded border px-2 py-1.5">Pengguna yang disetujui</span>
        <span className="text-muted-foreground rounded border px-2 py-1.5">Pengguna tersembunyi</span>
      </>
    );
  }
  if (step === "cari") {
    return (
      <>
        <span className="font-semibold">Tambahkan moderator</span>
        <span className="border-primary flex items-center gap-1.5 rounded border px-2 py-1.5">
          <Search className="text-muted-foreground size-3" />
          {BOT_HANDLE}
          <span className="bg-primary inline-block h-3 w-px animate-pulse" />
        </span>
        <Person name={BOT_HANDLE} />
      </>
    );
  }
  return (
    <>
      <span className="font-semibold">Moderator</span>
      <Person name="@moderator_tim" />
      <Person name={BOT_HANDLE} added />
      <span className="bg-primary text-primary-foreground mt-auto self-end rounded px-2 py-1">Simpan</span>
    </>
  );
}

/** Ilustrasi langkah di YouTube Studio (bukan tangkapan layar), dipakai wizard onboarding dan panduan. */
export function StudioStep({ step, caption, className }: { step: StudioStepId; caption: string; className?: string }) {
  return (
    <figure className={className}>
      <Frame>
        <Body step={step} />
      </Frame>
      <figcaption className="text-muted-foreground mt-2 text-center text-xs">{caption}</figcaption>
    </figure>
  );
}
