"use client";

import { BOT_HANDLE } from "@jagalive/shared";
import { CheckCircle2, Loader2, PlugZap, Unplug } from "lucide-react";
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
}

export function ChannelPanel({ channel }: ChannelPanelProps) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [checks, setChecks] = React.useState<ConnectionCheck[] | null>(null);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const status = STATUS_COPY[channel.connectionStatus];
  const connected = channel.connectionStatus === "CONNECTED";

  function runTest() {
    setChecks(null);
    startTransition(async () => {
      const result = await testChannelConnection();
      if (result.ok) {
        setChecks(result.checks);
        toast.success("Koneksi berhasil.");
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
            <AvatarImage src={channel.thumbnail ?? undefined} alt="" />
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
          <p className="text-muted-foreground text-sm">{status.hint}</p>

          <div className="flex flex-wrap gap-2">
            <Button onClick={runTest} disabled={pending}>
              {pending && !confirmOpen ? <Loader2 className="animate-spin" /> : <PlugZap />}
              {connected ? "Tes koneksi ulang" : "Tes koneksi"}
            </Button>
            {connected ? (
              <Button variant="outline" onClick={() => setConfirmOpen(true)} disabled={pending}>
                <Unplug />
                Putuskan channel
              </Button>
            ) : null}
          </div>

          {checks ? (
            <ul className="space-y-2 rounded-xl border p-4" data-testid="connection-checks">
              {checks.map((c) => (
                <li key={c.label} className="flex items-center gap-2 text-sm">
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-500" aria-hidden="true" />
                  {c.label}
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
        desc={`${BOT_HANDLE} berhenti memantau live chat channel ini. Kamu bisa menghubungkannya lagi kapan saja lewat tes koneksi.`}
        confirmText="Putuskan"
        destructive
        isLoading={pending}
        handleConfirm={runDisconnect}
      />
    </div>
  );
}
