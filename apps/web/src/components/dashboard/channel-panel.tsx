"use client";

import { BOT_HANDLE } from "@jagalive/shared";
import { CheckCircle2, CircleAlert, Link2, Loader2, PlugZap, Unplug } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { disconnectChannel, setAutoStart, testChannelConnection, type ConnectionCheck } from "@/lib/dashboard/actions";

type Status = "CONNECTED" | "PENDING_MOD" | "ERROR";

const STATUS_COPY: Record<Status, { label: string; className: string; hint: string }> = {
  CONNECTED: {
    label: "Terhubung",
    className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    hint: `${BOT_HANDLE} aktif sebagai moderator dan siap menjaga live chat-mu.`,
  },
  PENDING_MOD: {
    label: "Menunggu bot jadi moderator",
    className: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    hint: `Tambahkan ${BOT_HANDLE} sebagai moderator di YouTube Studio, lalu jalankan tes koneksi.`,
  },
  ERROR: {
    label: "Koneksi bermasalah",
    className: "bg-destructive/15 text-destructive",
    hint: "Bot tidak dapat mengakses live chat. Jalankan tes koneksi untuk memeriksa ulang.",
  },
};

interface ChannelPanelProps {
  channel: { title: string; thumbnail: string | null; youtubeChannelId: string; connectionStatus: Status; autoStart: boolean };
  /** Akun yang masuk dengan Google: email pemberi izin YouTube (null = izin belum/tidak ada). null untuk akun demo. */
  youtube?: { connectedAs: string | null } | null;
}

/** Status untuk channel yang dihubungkan lewat izin YouTube resmi (tanpa akun bot moderator). */
const YOUTUBE_STATUS_HINT: Record<Status, string> = {
  CONNECTED: "Izin YouTube aktif: spam dihapus atas nama channel-mu saat kamu live.",
  PENDING_MOD: "Hubungkan YouTube lalu jalankan tes koneksi.",
  ERROR: "Izin YouTube bermasalah. Jalankan tes koneksi untuk melihat penyebabnya, atau hubungkan ulang.",
};

export function ChannelPanel({ channel, youtube = null }: ChannelPanelProps) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [checks, setChecks] = React.useState<ConnectionCheck[] | null>(null);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const status = STATUS_COPY[channel.connectionStatus];
  const connected = channel.connectionStatus === "CONNECTED";
  const needsYoutube = youtube !== null && youtube.connectedAs === null;

  function runTest() {
    setChecks(null);
    startTransition(async () => {
      const result = await testChannelConnection();
      if (result.ok) {
        setChecks(result.checks);
        if (result.connected) toast.success("Koneksi berhasil.");
        else toast.error("Ada pemeriksaan yang belum lolos. Lihat keterangannya di bawah.");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  function runDisconnect() {
    startTransition(async () => {
      const result = await disconnectChannel();
      setConfirmOpen(false);
      if (result.ok) {
        setChecks(null);
        toast.success("Channel diputuskan. Pemantauan berhenti sampai koneksi dites ulang.");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  function toggleAutoStart(enabled: boolean) {
    startTransition(async () => {
      const result = await setAutoStart(enabled);
      if (result.ok) router.refresh();
      else toast.error(result.error);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <Avatar className="size-14 rounded-lg">
            <AvatarImage src={channel.thumbnail ?? undefined} alt="" referrerPolicy="no-referrer" />
            <AvatarFallback className="rounded-lg">{channel.title.slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 space-y-1">
            <CardTitle className="text-xl">{channel.title}</CardTitle>
            <CardDescription className="font-mono text-xs break-all">{channel.youtubeChannelId}</CardDescription>
          </div>
          <Badge className={status.className} data-testid="connection-status">
            {status.label}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground text-sm">{youtube ? YOUTUBE_STATUS_HINT[channel.connectionStatus] : status.hint}</p>
          {youtube?.connectedAs ? (
            <p className="text-muted-foreground text-xs" data-testid="youtube-connected-as">
              Izin YouTube dari akun <strong className="text-foreground">{youtube.connectedAs}</strong>
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {needsYoutube ? (
              <Button asChild data-testid="connect-youtube">
                <a href="/api/youtube/connect?next=/dashboard/settings/channel">
                  <Link2 />
                  Hubungkan YouTube
                </a>
              </Button>
            ) : (
              <Button onClick={runTest} disabled={pending}>
                {pending && !confirmOpen ? <Loader2 className="animate-spin" /> : <PlugZap />}
                {connected ? "Tes koneksi ulang" : "Tes koneksi"}
              </Button>
            )}
            {connected || youtube?.connectedAs ? (
              <Button variant="outline" onClick={() => setConfirmOpen(true)} disabled={pending}>
                <Unplug />
                Putuskan channel
              </Button>
            ) : null}
          </div>

          {checks ? (
            <ul className="space-y-2 rounded-xl border p-4" data-testid="connection-checks">
              {checks.map((c) => (
                <li key={c.label} className="flex items-start gap-2 text-sm" data-passed={c.passed}>
                  {c.passed ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" aria-hidden="true" />
                  ) : (
                    <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-500" aria-hidden="true" />
                  )}
                  <span className="flex flex-col gap-0.5">
                    {c.label}
                    {c.hint ? <span className="text-muted-foreground text-xs">{c.hint}</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Perilaku bot</CardTitle>
        </CardHeader>
        <CardContent>
          <Field orientation="horizontal" className="rounded-2xl border p-4">
            <Switch id="autoStart" checked={channel.autoStart} disabled={pending} onCheckedChange={toggleAutoStart} />
            <FieldContent>
              <FieldLabel htmlFor="autoStart">Mulai otomatis saat live dimulai</FieldLabel>
              <FieldDescription>
                Bot mendeteksi live-mu dan langsung memantau chat tanpa kamu perlu menekan tombol apa pun. Bila dimatikan,
                mulai pemantauan lewat tombol Mulai pantau di Live Monitor.
              </FieldDescription>
            </FieldContent>
          </Field>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Putuskan channel?"
        desc={
          youtube
            ? "Bot berhenti memantau channel ini dan izin YouTube yang kamu berikan dicabut di Google. Kamu bisa menghubungkannya lagi kapan saja."
            : `${BOT_HANDLE} berhenti memantau live chat channel ini. Kamu bisa menghubungkannya lagi kapan saja lewat tes koneksi.`
        }
        confirmText="Putuskan"
        destructive
        isLoading={pending}
        handleConfirm={runDisconnect}
      />
    </div>
  );
}
