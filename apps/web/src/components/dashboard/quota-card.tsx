import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatDate, formatHours } from "@/lib/dashboard/format";
import type { QuotaInfo } from "@/lib/dashboard/queries";

/** Kuota jam live pada periode berjalan; dipakai di Ringkasan dan Billing. */
export function QuotaCard({ quota, showLink = true }: { quota: QuotaInfo; showLink?: boolean }) {
  const unlimited = quota.totalSeconds === null;
  const percent = unlimited ? 0 : Math.min(100, Math.round((quota.usedSeconds / quota.totalSeconds!) * 100));
  const remaining = unlimited ? null : Math.max(0, quota.totalSeconds! - quota.usedSeconds);
  const low = !unlimited && percent >= 90;

  return (
    <Card className="h-full" data-testid="quota-card">
      <CardHeader className="pb-2">
        <CardDescription>Paket aktif</CardDescription>
        <CardTitle className="text-2xl">{quota.planName}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-muted-foreground">Jam live terpakai</span>
            <span className="font-medium tabular-nums">
              {formatHours(quota.usedSeconds)} / {unlimited ? "tanpa batas" : formatHours(quota.totalSeconds!)}
            </span>
          </div>
          <Progress value={unlimited ? 100 : percent} className={low ? "[&>div]:bg-destructive" : undefined} />
          <p className={low ? "text-destructive text-xs" : "text-muted-foreground text-xs"}>
            {unlimited
              ? "Kuota tidak dibatasi pada paket ini."
              : remaining === 0
                ? "Kuota habis. Naikkan paket untuk melanjutkan pemantauan."
                : `Sisa ${formatHours(remaining!)} (${100 - percent}%)`}
          </p>
        </div>
        {quota.periodEnd ? (
          <p className="text-muted-foreground text-xs">Periode berakhir {formatDate(quota.periodEnd)}</p>
        ) : null}
        {showLink ? (
          <Button asChild variant="outline" size="sm" className="w-full">
            <Link href="/dashboard/billing">Kelola paket</Link>
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
