import { BOT_HANDLE, BOT_OFF_DETAIL } from "@jagalive/shared";
import { Bot, Play, Power, PowerOff } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatNumber } from "@/lib/dashboard/format";
import { setBotEnabled, startYoutubeMonitoring } from "@/lib/live/actions";
import type { BotStatus } from "@/lib/live/youtube";
import { cn } from "@/lib/utils";

function describeState(status: BotStatus): string {
  if (status.state === "OFFLINE" || status.state === "NEVER" || status.state === "ERROR") return describeWorker(status);
  if (!status.enabled) return "Bot mati, tidak memakai kuota YouTube API. Nyalakan sebelum kamu mulai live; bot mati sendiri setelah siaran selesai.";
  if (status.detail === BOT_OFF_DETAIL) return "Bot dinyalakan; mencari siaran live…";
  return describeWorker(status);
}

function describeWorker(status: BotStatus): string {
  const title = status.title ? `“${status.title}”` : "Siaran";
  switch (status.state) {
    case "MONITORING":
      return `Memantau ${title}. Spam dihapus langsung di YouTube.`;
    case "WAITING":
      return status.detail ?? "Menunggu siaran live di channel-mu (dicek tiap menit). Pemantauan mulai begitu kamu live.";
    case "PAUSED":
      return status.title ? `${title} sedang live, tetapi tidak dipantau: ${status.detail ?? "dijeda"}.` : (status.detail ?? "Pemantauan dijeda.");
    case "ERROR":
      return `Bot berhenti: ${status.detail ?? "terjadi masalah"}.`;
    case "OFFLINE":
      return "Worker tidak berjalan. Jalankan npm run worker di komputer yang terhubung ke YouTube.";
    case "NEVER":
      return "Bot belum pernah dijalankan untuk channel ini. Ikuti panduan apps/worker/README.md untuk menghubungkan YouTube.";
  }
}

const relative = (seconds: number | null) =>
  seconds === null ? "belum pernah" : seconds < 60 ? `${seconds} dtk lalu` : seconds < 3600 ? `${Math.round(seconds / 60)} mnt lalu` : `${Math.round(seconds / 3600)} jam lalu`;

/** Status bot moderator (worker YouTube) untuk channel ini, dengan tombol "Mulai pantau" bila ada siaran yang belum dipantau. */
export function BotStatusCard({ status, compact = false }: { status: BotStatus; compact?: boolean }) {
  const quotaPercent = status.quotaBudget > 0 ? Math.min(100, (status.quotaUsed / status.quotaBudget) * 100) : 0;
  return (
    <Card data-testid="bot-status" data-state={status.state}>
      <CardHeader className={cn("flex flex-row flex-wrap items-center justify-between gap-3 space-y-0", compact ? "py-3" : "pt-4 pb-2")}>
        <div className="flex min-w-0 items-center gap-3">
          <span className="bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg">
            <Bot className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              Bot {BOT_HANDLE}
              <Badge
                className={cn(
                  "px-1.5 py-0 text-[10px]",
                  status.online && status.enabled ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : status.state === "ERROR" ? "bg-destructive/15 text-destructive" : "",
                )}
                variant={(status.online && status.enabled) || status.state === "ERROR" ? "default" : "secondary"}
                data-testid="bot-online"
              >
                {status.online ? (status.enabled ? "Aktif" : "Mati") : status.state === "ERROR" ? "Berhenti" : "Offline"}
              </Badge>
            </CardTitle>
            <CardDescription className="text-xs" data-testid="bot-detail">
              {describeState(status)}
            </CardDescription>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {status.canStart ? (
            <form action={startYoutubeMonitoring}>
              <Button type="submit" size="sm" data-testid="bot-start">
                <Play />
                Mulai pantau
              </Button>
            </form>
          ) : null}
          {status.canToggle ? (
            <form action={setBotEnabled.bind(null, !status.enabled)}>
              <Button type="submit" size="sm" variant={status.enabled ? "outline" : "default"} data-testid="bot-toggle" data-enabled={status.enabled ? "true" : "false"}>
                {status.enabled ? <PowerOff /> : <Power />}
                {status.enabled ? "Matikan bot" : "Nyalakan bot"}
              </Button>
            </form>
          ) : null}
        </div>
      </CardHeader>
      {compact || status.state === "NEVER" ? null : (
        <CardContent className="grid gap-4 pb-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="text-muted-foreground flex justify-between text-xs">
              <span>Kuota YouTube API hari ini</span>
              <span className="tabular-nums">
                {formatNumber(status.quotaUsed)} / {formatNumber(status.quotaBudget)} unit
              </span>
            </div>
            <Progress value={quotaPercent} aria-label="Pemakaian kuota YouTube API" />
          </div>
          <p className="text-muted-foreground self-end text-xs sm:text-right">Detak terakhir: {relative(status.secondsSinceSeen)}</p>
        </CardContent>
      )}
    </Card>
  );
}
