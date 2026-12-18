import { IconInfoCircle, IconTrendingDown, IconTrendingUp } from "@tabler/icons-react";

import { HudCorners } from "@/components/dashboard/hud";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface StatsCardProps {
  title: string;
  description: string;
  value: string;
  /** Perubahan persen dibanding periode sebelumnya; null bila tidak ada pembanding. */
  changePercent: number | null;
  comparisonLabel?: string;
  /** Keterangan pengganti perbandingan, untuk halaman yang tidak punya periode pembanding. */
  hint?: string;
}

/** Kartu statistik bergaya panel HUD JagaLive: label mono, angka besar, dan chip perubahan. */
export function StatsCard({ title, description, value, changePercent, comparisonLabel = "vs 30 hari sebelumnya", hint }: StatsCardProps) {
  const up = (changePercent ?? 0) >= 0;
  return (
    <div data-slot="card" className="bg-card text-card-foreground relative flex h-full w-full flex-col justify-between gap-3 border p-4">
      <HudCorners />
      <div className="flex items-start justify-between gap-2">
        <p className="text-muted-foreground font-mono text-[11px] leading-snug tracking-[0.16em] uppercase">{title}</p>
        <TooltipProvider>
          <Tooltip delayDuration={50}>
            <TooltipTrigger className="-mt-0.5 shrink-0">
              <IconInfoCircle className="text-muted-foreground size-4 stroke-[1.5]" />
              <span className="sr-only">Info {title}</span>
            </TooltipTrigger>
            <TooltipContent>{description}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
      <p className="text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{value}</p>
      <div className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-xs">
        {changePercent === null ? (
          <span>{hint ?? "Belum ada pembanding"}</span>
        ) : (
          <>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-mono font-medium tabular-nums",
                up ? "bg-primary/12 text-primary" : "bg-muted text-foreground",
              )}
            >
              {up ? <IconTrendingUp className="size-3.5" aria-hidden="true" /> : <IconTrendingDown className="size-3.5" aria-hidden="true" />}
              {up ? "+" : ""}
              {changePercent.toLocaleString("id-ID")}%
            </span>
            <span>{comparisonLabel}</span>
          </>
        )}
      </div>
    </div>
  );
}

/** Persen perubahan dibulatkan; null bila periode sebelumnya kosong. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  const percent = Math.round(((current - previous) / previous) * 100);
  // Masih ada isinya: jangan dibulatkan menjadi -100%.
  return percent === -100 && current > 0 ? -99 : percent;
}
