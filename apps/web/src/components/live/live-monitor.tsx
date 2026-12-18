"use client";

import { IconInfoCircle } from "@tabler/icons-react";
import { Ban, Check, ChevronsDown, Clock, MessageSquare, Radio, ShieldAlert, ShieldCheck, Square, Timer, Trash2, UserX, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HudCorners } from "@/components/dashboard/hud";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { manualAction, stopLive } from "@/lib/live/actions";
import {
  formatDuration,
  type EndReason,
  type FeedItem,
  type FeedVerdict,
  type LiveMode,
  type LiveStats,
  type ManualActionKind,
} from "@/lib/live/types";
import { cn } from "@/lib/utils";

const MAX_ITEMS = 400;

const LAYER_LABEL: Record<string, string> = {
  KEYWORD: "Kata kunci",
  REGEX: "Pola regex",
  LINK: "Tautan",
  AI: "AI",
  REPUTATION: "Reputasi",
  MANUAL: "Manual",
  BRAND: "Merek",
  FLOOD: "Banjir",
};

const ACTION_LABEL: Record<string, string> = {
  FLAG: "Ditandai (simulasi)",
  DELETE: "Dihapus",
  TIMEOUT: "Timeout",
  BAN: "Di-ban",
};

const ROLE_LABEL = { owner: "Pemilik channel", moderator: "Moderator" } as const;

const SEVERITY: Record<string, number> = { FLAG: 0, DELETE: 1, TIMEOUT: 2, BAN: 3 };

const MANUAL_BUTTONS: Record<ManualActionKind, { label: string; icon: LucideIcon }> = {
  DELETE: { label: "Hapus pesan", icon: Trash2 },
  TIMEOUT: { label: "Timeout pengguna", icon: Timer },
  BAN: { label: "Ban pengguna", icon: Ban },
  NOT_SPAM: { label: "Tandai bukan spam", icon: ShieldCheck },
};

const END_COPY: Record<EndReason, string> = {
  manual: "Sesi live dihentikan.",
  quota: "Kuota jam live bulan ini habis, jadi moderasi dihentikan. Naikkan paket di halaman Billing untuk melanjutkan.",
  stale: "Sesi berakhir karena tidak aktif.",
  "chat-ended": "Siaran selesai. Ringkasan sesi tersedia di halaman Sesi Live.",
  offline: "Stream offline lebih dari 5 menit, jadi pemantauan dihentikan.",
  "api-quota": "Kuota YouTube Data API hari ini habis, jadi pemantauan dihentikan. Kuota direset tengah malam waktu Pasifik.",
  stopped: "Worker dimatikan, jadi pemantauan berhenti.",
  suspended: "Akun disuspend, jadi pemantauan dihentikan.",
  disconnected: "Channel diputuskan, jadi pemantauan dihentikan.",
  "bot-off": "Bot dimatikan, jadi pemantauan dihentikan. Nyalakan bot lagi untuk melanjutkan siaran yang sama.",
};

/** Status pengiriman tindakan ke YouTube (hanya siaran sungguhan). */
function DeliveryBadge({ verdict }: { verdict: FeedVerdict }) {
  if (verdict.unban) {
    const unban = { PENDING: "Mencabut ban di YouTube…", APPLIED: "Ban dicabut di YouTube", FAILED: "Gagal mencabut ban", SKIPPED: "Ban tidak dicabut (mode uji)" }[verdict.unban];
    return (
      <span className={cn("text-[10px]", verdict.unban === "FAILED" ? "text-destructive" : "text-muted-foreground", verdict.unban === "PENDING" && "animate-pulse")} data-testid="delivery">
        {unban}
      </span>
    );
  }
  if (!verdict.delivery || verdict.undone) return null;
  if (verdict.delivery === "PENDING") {
    return (
      <span className="text-muted-foreground animate-pulse text-[10px]" data-testid="delivery">
        Mengirim ke YouTube…
      </span>
    );
  }
  if (verdict.delivery === "FAILED") {
    return (
      <span className="text-destructive text-[10px]" title={verdict.deliveryError ?? undefined} data-testid="delivery">
        Gagal di YouTube
      </span>
    );
  }
  if (verdict.delivery === "SKIPPED") {
    return (
      <span className="text-muted-foreground text-[10px]" title={verdict.deliveryError ?? undefined} data-testid="delivery">
        Hanya dicatat
      </span>
    );
  }
  return (
    <span className="flex items-center gap-0.5 text-[10px] text-emerald-600 dark:text-emerald-400" data-testid="delivery">
      <Check className="size-3" aria-hidden="true" />
      di YouTube
    </span>
  );
}

/** Kartu statistik Live Monitor bergaya panel HUD (braket sudut, label mono), senada dengan kartu Ringkasan. */
function LiveStatCard({
  label,
  description,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  description: string;
  value: number;
  hint: string;
  icon: LucideIcon;
  tone?: "danger";
}) {
  return (
    <div data-slot="card" className="bg-card text-card-foreground relative flex h-full flex-col justify-between gap-3 border p-4">
      <HudCorners />
      <div className="flex items-start justify-between gap-3">
        <p className="text-muted-foreground flex min-w-0 items-center gap-2 font-mono text-[11px] tracking-[0.16em] uppercase">
          <Icon className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{label}</span>
        </p>
        <TooltipProvider>
          <Tooltip delayDuration={50}>
            <TooltipTrigger className="-mt-0.5 shrink-0">
              <IconInfoCircle className="text-muted-foreground size-4 stroke-[1.5]" />
              <span className="sr-only">Info {label}</span>
            </TooltipTrigger>
            <TooltipContent>
              <p>{description}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
      <div className={cn("text-3xl font-semibold tracking-tight tabular-nums", tone === "danger" && value > 0 && "text-destructive")}>
        {value.toLocaleString("id-ID")}
      </div>
      <p className="text-muted-foreground text-xs">{hint}</p>
    </div>
  );
}

function manualKindsFor(item: FeedItem): ManualActionKind[] {
  const verdict = item.verdict;
  if (!verdict || verdict.undone) return ["DELETE", "TIMEOUT", "BAN"];
  const severity = SEVERITY[verdict.action] ?? 0;
  const kinds: ManualActionKind[] = [];
  if (severity < SEVERITY.DELETE!) kinds.push("DELETE");
  if (severity < SEVERITY.TIMEOUT!) kinds.push("TIMEOUT");
  if (severity < SEVERITY.BAN!) kinds.push("BAN");
  kinds.push("NOT_SPAM");
  return kinds;
}

function FeedRow({
  item,
  interactive,
  busy,
  onAction,
}: {
  item: FeedItem;
  interactive: boolean;
  busy: boolean;
  onAction: (item: FeedItem, kind: ManualActionKind) => void;
}) {
  const verdict = item.verdict;
  const active = verdict !== null && !verdict.undone;
  const removed = active && verdict.action !== "FLAG";
  // Pesan pemilik channel dan moderator tidak dinilai dan tidak bisa ditindak (YouTube juga tidak mengizinkannya).
  const actionable = interactive && !item.role;

  return (
    <li
      data-testid="feed-row"
      data-index={item.index}
      data-spam={active ? "true" : "false"}
      className={cn(
        "group flex items-start gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
        active && verdict.action !== "FLAG" && "bg-destructive/10",
        active && verdict.action === "FLAG" && "bg-amber-500/10",
      )}
    >
      <span
        aria-hidden="true"
        className="bg-muted text-muted-foreground mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold uppercase"
      >
        {item.authorName[0]}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="text-muted-foreground text-xs font-medium">{item.authorName}</span>
          {item.role ? (
            <Badge variant="outline" className="px-1.5 py-0 text-[10px]" data-testid="role-badge">
              {ROLE_LABEL[item.role]}
            </Badge>
          ) : null}
          {verdict ? (
            <>
              <Badge
                variant={verdict.undone ? "outline" : "destructive"}
                className={cn("px-1.5 py-0 text-[10px]", verdict.action === "FLAG" && !verdict.undone && "bg-amber-500 text-black")}
              >
                {verdict.undone ? "Dibatalkan" : ACTION_LABEL[verdict.action]}
              </Badge>
              <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                {LAYER_LABEL[verdict.layer] ?? verdict.layer}
              </Badge>
              {!verdict.manual ? (
                <span className="text-muted-foreground text-[10px] tabular-nums">{Math.round(verdict.score * 100)}%</span>
              ) : null}
              <DeliveryBadge verdict={verdict} />
            </>
          ) : null}
        </div>
        <p className={cn("break-words", removed && "text-muted-foreground decoration-destructive line-through")}>{item.text}</p>
        {verdict && !verdict.manual && verdict.rule ? (
          <p className="text-muted-foreground mt-0.5 font-mono text-[11px] break-all">{verdict.rule}</p>
        ) : null}
      </div>

      {actionable ? (
        <div className="flex shrink-0 gap-0.5 opacity-100 transition-opacity md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
          {manualKindsFor(item).map((kind) => {
            const { label, icon: Icon } = MANUAL_BUTTONS[kind];
            return (
              <Button
                key={kind}
                type="button"
                variant="ghost"
                size="icon-sm"
                title={label}
                aria-label={`${label}: ${item.authorName}`}
                disabled={busy}
                onClick={() => onAction(item, kind)}
              >
                <Icon />
              </Button>
            );
          })}
        </div>
      ) : null}
    </li>
  );
}

export function LiveMonitor({
  sessionId,
  title,
  initialItems,
  initialStats,
  lastIndex,
  mode = "simulation",
  botCard,
}: {
  sessionId: string;
  title: string;
  initialItems: FeedItem[];
  initialStats: LiveStats;
  /** Indeks pesan terakhir yang sudah termuat di `initialItems`. */
  lastIndex: number;
  /** "youtube" = siaran sungguhan yang dipantau worker; tindakan dijalankan di YouTube. */
  mode?: LiveMode;
  /** Kartu status bot; disembunyikan setelah sesi berakhir karena isinya sudah tidak berlaku. */
  botCard?: React.ReactNode;
}) {
  const youtube = mode === "youtube";
  const router = useRouter();
  const [items, setItems] = React.useState(initialItems);
  const [stats, setStats] = React.useState(initialStats);
  const [connection, setConnection] = React.useState<"connecting" | "open" | "reconnecting" | "closed">("connecting");
  const [endedReason, setEndedReason] = React.useState<EndReason | null>(initialStats.status === "ENDED" ? "manual" : null);
  const [hideNormal, setHideNormal] = React.useState(false);
  const [pinned, setPinned] = React.useState(true);
  const [confirmStop, setConfirmStop] = React.useState(false);
  const [pending, startTransition] = React.useTransition();
  const lastSeen = React.useRef(lastIndex);
  const scroller = React.useRef<HTMLDivElement>(null);

  // Aliran SSE. Browser menyambung ulang sendiri dan melanjutkan dari Last-Event-ID tanpa pesan ganda.
  React.useEffect(() => {
    if (endedReason) return;
    const source = new EventSource(`/api/live/${sessionId}/stream?after=${lastSeen.current}`);
    source.onopen = () => setConnection("open");
    source.onerror = () => setConnection(source.readyState === EventSource.CLOSED ? "closed" : "reconnecting");
    source.addEventListener("message", (event) => {
      const item = JSON.parse((event as MessageEvent<string>).data) as FeedItem;
      if (item.index <= lastSeen.current) return;
      lastSeen.current = item.index;
      setItems((previous) => [...previous, item].slice(-MAX_ITEMS));
    });
    source.addEventListener("stats", (event) => setStats(JSON.parse((event as MessageEvent<string>).data) as LiveStats));
    // Siaran YouTube: vonis berubah setelah pesan tampil (mengirim → dijalankan/gagal, aksi manual, pencabutan ban).
    source.addEventListener("verdicts", (event) => {
      const verdicts = JSON.parse((event as MessageEvent<string>).data) as Record<string, FeedVerdict>;
      setItems((previous) => previous.map((item) => (verdicts[item.id] ? { ...item, verdict: verdicts[item.id]! } : item)));
    });
    source.addEventListener("ended", (event) => {
      const { reason } = JSON.parse((event as MessageEvent<string>).data) as { reason: EndReason };
      setEndedReason(reason);
      setConnection("closed");
      source.close();
    });
    return () => source.close();
  }, [sessionId, endedReason]);

  // Gulir otomatis ke pesan terbaru selama pengguna tidak menggulir ke atas.
  React.useEffect(() => {
    const el = scroller.current;
    if (el && pinned) el.scrollTop = el.scrollHeight;
  }, [items, pinned, hideNormal]);

  function handleScroll() {
    const el = scroller.current;
    if (el) setPinned(el.scrollHeight - el.scrollTop - el.clientHeight < 48);
  }

  function handleAction(item: FeedItem, kind: ManualActionKind) {
    startTransition(async () => {
      const result = await manualAction({ sessionId, messageId: item.id, kind });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setItems((previous) => previous.map((entry) => (entry.index === result.item.index ? result.item : entry)));
      setStats(result.stats);
      if (kind === "NOT_SPAM") {
        toast.success(
          youtube
            ? "Ditandai bukan spam. Timeout/ban dicabut di YouTube dalam beberapa detik; pesan yang sudah dihapus tidak bisa dikembalikan."
            : "Ditandai bukan spam dan dilaporkan sebagai salah deteksi.",
        );
      } else {
        toast.success(youtube ? `${MANUAL_BUTTONS[kind].label}: dikirim ke YouTube.` : `${MANUAL_BUTTONS[kind].label} berhasil.`);
      }
    });
  }

  function handleStop() {
    startTransition(async () => {
      await stopLive(sessionId);
    });
  }

  const live = !endedReason;
  const visible = hideNormal ? items.filter((item) => item.verdict !== null) : items;
  const remaining = stats.remainingSeconds;
  const lowQuota = remaining !== null && remaining < 600;

  return (
    <div className="flex flex-col gap-4">
      {live ? botCard : null}
      {/* Kepala sesi */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-lg",
              live ? "bg-destructive/15 text-destructive" : "bg-muted text-muted-foreground",
            )}
          >
            <Radio className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-lg leading-tight font-semibold">{title}</h2>
            <p className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
              <span className="flex items-center gap-1" data-testid="elapsed">
                <Clock className="size-3" aria-hidden="true" /> {formatDuration(stats.elapsedSeconds)}
              </span>
              <span className={cn(lowQuota && "text-amber-500")}>
                Sisa kuota: {remaining === null ? "tanpa batas" : formatDuration(remaining)}
              </span>
              {youtube ? (
                <span className="flex items-center gap-1">
                  <span className="size-1.5 rounded-full bg-red-500" aria-hidden="true" />
                  Siaran YouTube sungguhan: tindakan dijalankan di YouTube
                </span>
              ) : (
                <span>Mode simulasi (aliran chat palsu)</span>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={live ? "default" : "secondary"} data-testid="status-badge">
            {live ? (connection === "open" ? "Memantau" : "Menyambung…") : "Selesai"}
          </Badge>
          {live ? (
            <Button type="button" variant="outline" onClick={() => setConfirmStop(true)} disabled={pending}>
              <Square />
              Berhenti
            </Button>
          ) : null}
        </div>
      </div>

      {endedReason ? (
        <div role="status" className="bg-muted/50 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm">
          <span>{END_COPY[endedReason] ?? "Sesi live berakhir."}</span>
          <Button type="button" size="sm" onClick={() => router.refresh()}>
            Lihat ringkasan
          </Button>
        </div>
      ) : null}

      {live && stats.emergencyActive ? (
        <div
          role="status"
          data-testid="emergency-banner"
          className="border-destructive/40 bg-destructive/10 flex items-start gap-3 rounded-xl border px-4 py-3 text-sm"
        >
          <ShieldAlert className="text-destructive mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Mode Darurat aktif.</strong> Lonjakan spam terdeteksi, jadi penyaringan diperketat sementara
            (sisa ±{formatDuration(stats.emergencySecondsLeft)} setelah serangan reda).
          </span>
        </div>
      ) : null}

      {/* Statistik */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-testid="stats">
        <LiveStatCard
          label="Pesan diperiksa"
          description="Semua pesan live chat yang diperiksa engine deteksi sejak sesi dimulai."
          value={stats.messagesChecked}
          hint="Sejak sesi dimulai"
          icon={MessageSquare}
        />
        <LiveStatCard
          label="Spam dihapus"
          description="Pesan yang dihapus, di-timeout, atau di-ban (tanpa yang dibatalkan)."
          value={stats.spamDeleted}
          hint={
            stats.messagesChecked > 0
              ? `${((stats.spamDeleted / stats.messagesChecked) * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}% dari semua pesan`
              : "Menunggu pesan pertama"
          }
          icon={Trash2}
          tone="danger"
        />
        <LiveStatCard
          label="Di-timeout"
          description="Pengguna yang di-timeout karena pelanggaran berulang."
          value={stats.usersTimedOut}
          hint="Pelanggaran kedua (kebijakan standar)"
          icon={Timer}
        />
        <LiveStatCard
          label="Di-ban"
          description="Pengguna yang di-ban. Akun yang di-ban tidak bisa mengirim pesan lagi di sesi ini."
          value={stats.usersBanned}
          hint="Pelanggaran ketiga (kebijakan standar)"
          icon={UserX}
          tone="danger"
        />
      </div>

      {/* Feed chat */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0 pt-4 pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-medium">
            Live chat
            <span
              className={cn(
                "size-2 rounded-full",
                connection === "open" ? "bg-emerald-500" : connection === "closed" ? "bg-muted-foreground" : "animate-pulse bg-amber-500",
              )}
              aria-hidden="true"
            />
            <span className="text-muted-foreground text-xs font-normal">
              {connection === "open" ? "terhubung" : connection === "closed" ? "terputus" : "menyambung ulang…"}
            </span>
          </CardTitle>
          <label className="flex cursor-pointer items-center gap-2 text-xs">
            <Switch checked={hideNormal} onCheckedChange={setHideNormal} aria-label="Sembunyikan chat wajar" />
            Hanya tampilkan yang ditindak
          </label>
        </CardHeader>
        <CardContent className="relative p-0">
          <div
            ref={scroller}
            onScroll={handleScroll}
            role="log"
            aria-label="Aliran live chat"
            className="h-[26rem] overflow-y-auto border-t p-2 md:h-[32rem]"
          >
            {visible.length === 0 ? (
              <p className="text-muted-foreground p-6 text-center text-sm">
                {hideNormal ? "Belum ada pesan yang ditindak." : "Menunggu pesan pertama…"}
              </p>
            ) : (
              <ul className="flex flex-col gap-0.5">
                {visible.map((item) => (
                  <FeedRow key={item.id} item={item} interactive={live} busy={pending} onAction={handleAction} />
                ))}
              </ul>
            )}
          </div>
          {!pinned ? (
            <Button
              type="button"
              size="sm"
              className="absolute right-4 bottom-4 shadow-lg"
              onClick={() => {
                setPinned(true);
                const el = scroller.current;
                if (el) el.scrollTop = el.scrollHeight;
              }}
            >
              <ChevronsDown />
              Pesan terbaru
            </Button>
          ) : null}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmStop}
        onOpenChange={setConfirmStop}
        title={youtube ? "Hentikan pemantauan siaran ini?" : "Hentikan live simulasi?"}
        desc={
          youtube
            ? "Bot berhenti memantau chat siaran ini dan durasinya dicatat ke kuota jam live. Selama siaran masih berlangsung, kamu bisa memantau lagi lewat tombol Mulai pantau."
            : "Moderasi berhenti dan durasi sesi dicatat ke kuota jam live bulan ini."
        }
        cancelBtnText="Batal"
        confirmText="Berhenti"
        destructive
        isLoading={pending}
        handleConfirm={handleStop}
      />
    </div>
  );
}
