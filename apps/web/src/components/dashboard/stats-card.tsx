import { IconInfoCircle, IconTrendingDown, IconTrendingUp } from "@tabler/icons-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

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

/** Kartu statistik: markup mengikuti StatsCard template shadcn-admin (dashboard-10 / analytics). */
export function StatsCard({ title, description, value, changePercent, comparisonLabel = "vs 30 hari sebelumnya", hint }: StatsCardProps) {
  const up = (changePercent ?? 0) >= 0;
  return (
    <Card className="bg-muted h-full w-full">
      <CardHeader className="flex flex-row items-center justify-between px-4 pt-2 pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">{title}</CardTitle>
        <TooltipProvider>
          <Tooltip delayDuration={50}>
            <TooltipTrigger>
              <IconInfoCircle className="text-muted-foreground scale-90 stroke-[1.25]" />
              <span className="sr-only">Info</span>
            </TooltipTrigger>
            <TooltipContent>{description}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </CardHeader>
      <CardContent className="px-4 pt-0 pb-3">
        <div className="text-lg font-bold tabular-nums sm:text-2xl">{value}</div>
        <div className="text-muted-foreground flex items-center gap-1 text-xs font-medium">
          {changePercent === null ? (
            <span>{hint ?? "Belum ada pembanding"}</span>
          ) : (
            <>
              {up ? <IconTrendingUp size={20} /> : <IconTrendingDown size={20} />}
              <span>
                {up ? "+" : ""}
                {changePercent.toLocaleString("id-ID")}%
              </span>
              <span className="font-normal">{comparisonLabel}</span>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/** Persen perubahan dibulatkan; null bila periode sebelumnya kosong. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  const percent = Math.round(((current - previous) / previous) * 100);
  // Masih ada isinya: jangan dibulatkan menjadi -100%.
  return percent === -100 && current > 0 ? -99 : percent;
}
