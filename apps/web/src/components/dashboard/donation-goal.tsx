"use client";

import { formatRupiah } from "@jagalive/shared";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { saveDonationGoal } from "@/lib/donations/actions";
import type { GoalProgress } from "@/lib/donations/stats";

import { UrlRow } from "./donation-settings";

interface DonationGoalProps {
  baseUrl: string;
  overlayToken: string;
  progress: GoalProgress | null;
  defaultTitle: string;
  defaultAmount: number | null;
}

export function DonationGoal({ baseUrl, overlayToken, progress, defaultTitle, defaultAmount }: DonationGoalProps) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [title, setTitle] = React.useState(defaultTitle);
  const [amount, setAmount] = React.useState(defaultAmount === null ? "" : String(defaultAmount));
  const [restart, setRestart] = React.useState(false);

  function save() {
    startTransition(async () => {
      const result = await saveDonationGoal({ title, amount: amount.trim() === "" ? null : Number(amount), restart });
      if (result.ok) {
        toast.success(amount.trim() === "" ? "Target dihapus." : "Target disimpan.");
        setRestart(false);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Target donasi, leaderboard & running text</CardTitle>
        <CardDescription>Tampilkan progres target dan donatur teratas di layar live, sebagai browser source terpisah di OBS.</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          {progress ? (
            <p className="text-sm" data-testid="goal-progress">
              Progres: <strong>{formatRupiah(progress.current)}</strong> dari {formatRupiah(progress.target)} ({progress.percent}%)
            </p>
          ) : (
            <p className="text-muted-foreground text-sm">Belum ada target.</p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="goal-title">Judul target</FieldLabel>
              <Input id="goal-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="Beli mic baru" />
            </Field>
            <Field>
              <FieldLabel htmlFor="goal-amount">Target (Rp)</FieldLabel>
              <Input id="goal-amount" type="number" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Kosongkan untuk menghapus" />
            </Field>
          </div>
          <Field orientation="horizontal" className="rounded-xl border p-3">
            <Switch id="goal-restart" checked={restart} onCheckedChange={setRestart} />
            <FieldContent>
              <FieldLabel htmlFor="goal-restart">Mulai hitung dari nol</FieldLabel>
              <FieldDescription>Hanya donasi setelah sekarang yang dihitung ke target.</FieldDescription>
            </FieldContent>
          </Field>
          <UrlRow label="URL target donasi" url={`${baseUrl}/overlay/${overlayToken}/goal`} secret />
          <UrlRow
            label="URL leaderboard"
            url={`${baseUrl}/overlay/${overlayToken}/leaderboard?period=month`}
            hint="Ganti period=month dengan day (hari ini) atau all (sepanjang waktu)."
            secret
          />
          <UrlRow
            label="URL running text"
            url={`${baseUrl}/overlay/${overlayToken}/ticker?period=month`}
            hint="Teks berjalan donasi terbaru, donatur teratas, dan target. Di OBS: lebar 1920, tinggi 60, taruh di bawah layar."
            secret
          />
        </FieldGroup>
      </CardContent>
      <CardFooter>
        <Button onClick={save} disabled={pending} data-testid="goal-save">
          Simpan target
        </Button>
      </CardFooter>
    </Card>
  );
}
