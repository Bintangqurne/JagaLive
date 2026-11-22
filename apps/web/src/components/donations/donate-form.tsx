"use client";

import { formatRupiah } from "@jagalive/shared";
import { CheckCircle2, Clock, Heart, Loader2 } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/marketing/ui/button";
import { Input } from "@/components/marketing/ui/input";
import { Label } from "@/components/marketing/ui/label";
import { openSnap } from "@/lib/billing/snap-client";
import { confirmDonation, createDonation } from "@/lib/donations/actions";
import { createDonationSchema, DONATION_PRESETS, MAX_MESSAGE_LENGTH } from "@/lib/donations/schemas";
import { cn } from "@/lib/utils";

interface DonateFormProps {
  slug: string;
  displayName: string;
  minAmount: number;
  /** Mode pembayaran, hanya untuk label ("uji" bila Midtrans Sandbox / simulasi). */
  sandbox: boolean;
}

type Phase = { kind: "form" } | { kind: "done" } | { kind: "waiting"; orderId: string };

export function DonateForm({ slug, displayName, minAmount, sandbox }: DonateFormProps) {
  const [phase, setPhase] = React.useState<Phase>({ kind: "form" });
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [amount, setAmount] = React.useState<number>(DONATION_PRESETS[1]);
  const [message, setMessage] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  async function settle(orderId: string) {
    const result = await confirmDonation(orderId);
    if (!result.ok) {
      setError(result.error);
      setPhase({ kind: "waiting", orderId });
      return;
    }
    if (result.outcome === "PAID") {
      setPhase({ kind: "done" });
    } else if (result.outcome === "FAILED") {
      setPhase({ kind: "form" });
      setError("Pembayaran gagal atau kedaluwarsa. Silakan coba lagi.");
    } else {
      setPhase({ kind: "waiting", orderId });
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const parsed = createDonationSchema.safeParse({ slug, donorName: name, donorEmail: email, amount, message });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Data tidak valid.");
      return;
    }
    if (amount < minAmount) {
      setError(`Donasi minimal ${formatRupiah(minAmount)}.`);
      return;
    }
    startTransition(async () => {
      const result = await createDonation(parsed.data);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (!result.snap) {
        await settle(result.orderId);
        return;
      }
      try {
        const outcome = await openSnap(result.snap);
        if (outcome === "error") setError("Pembayaran ditolak. Coba metode lain.");
        await settle(result.orderId);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Gagal membuka pembayaran.");
      }
    });
  }

  if (phase.kind === "done") {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center" data-testid="donation-done">
        <CheckCircle2 className="size-12 text-emerald-500" aria-hidden="true" />
        <h2 className="text-xl font-semibold">Terima kasih!</h2>
        <p className="text-muted-foreground text-sm">Donasimu untuk {displayName} sudah diterima dan akan muncul di layar live.</p>
        <Button variant="secondary" className="clip-corner-sm" onClick={() => { setPhase({ kind: "form" }); setMessage(""); }}>
          Donasi lagi
        </Button>
      </div>
    );
  }

  if (phase.kind === "waiting") {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center" data-testid="donation-waiting">
        <Clock className="text-muted-foreground size-12" aria-hidden="true" />
        <h2 className="text-xl font-semibold">Menunggu pembayaran</h2>
        <p className="text-muted-foreground text-sm">
          Setelah kamu membayar, klik tombol di bawah untuk memastikan. No. order <span className="text-primary font-mono">{phase.orderId}</span>.
        </p>
        {error ? <p role="alert" className="text-destructive text-sm">{error}</p> : null}
        <Button disabled={pending} className="clip-corner-sm" onClick={() => startTransition(async () => { setError(null); await settle(phase.orderId); })} data-testid="donation-check">
          {pending ? <Loader2 className="animate-spin" /> : null}
          Cek status pembayaran
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div className="grid gap-2">
        <Label htmlFor="donor-name">Nama</Label>
        <Input id="donor-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama atau Anonim" maxLength={40} autoComplete="nickname" />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="donor-email">Email (opsional)</Label>
        <Input id="donor-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="untuk bukti pembayaran" maxLength={120} autoComplete="email" />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="donor-amount">Nominal (Rp)</Label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Pilihan nominal">
          {DONATION_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setAmount(preset)}
              className={cn(
                "clip-corner-sm border px-3 py-1.5 font-mono text-sm tabular-nums transition-colors",
                amount === preset
                  ? "border-primary bg-primary/10 text-primary shadow-[inset_0_0_12px_color-mix(in_oklab,var(--primary)_25%,transparent)]"
                  : "border-input hover:border-primary/50 hover:bg-primary/5",
              )}
            >
              {formatRupiah(preset)}
            </button>
          ))}
        </div>
        <Input
          id="donor-amount"
          type="number"
          inputMode="numeric"
          min={minAmount}
          value={Number.isNaN(amount) ? "" : amount}
          onChange={(e) => setAmount(e.target.value === "" ? Number.NaN : Number(e.target.value))}
        />
        <p className="text-muted-foreground text-xs">Minimal {formatRupiah(minAmount)}.</p>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="donor-message">Pesan</Label>
        <textarea
          id="donor-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={MAX_MESSAGE_LENGTH}
          rows={3}
          placeholder="Semangat terus, kak!"
          className="border-input bg-background focus-visible:border-primary focus-visible:ring-primary/30 w-full rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-2"
        />
        <p className="text-muted-foreground text-xs">
          <span className="font-mono">{message.length}/{MAX_MESSAGE_LENGTH}</span>. Pesan diperiksa otomatis; yang berisi promosi judi atau spam tidak akan ditampilkan di layar live.
        </p>
      </div>

      {error ? (
        <p role="alert" className="text-destructive text-sm" data-testid="donation-error">
          {error}
        </p>
      ) : null}

      <Button
        type="submit"
        disabled={pending}
        data-testid="donation-submit"
        className="clip-corner font-mono tracking-wider"
      >
        {pending ? <Loader2 className="animate-spin" /> : <Heart />}
        {pending ? "Memproses..." : `Donasi ${Number.isFinite(amount) ? formatRupiah(amount) : ""}`.trim()}
      </Button>
      {sandbox ? (
        <p className="text-muted-foreground text-center font-mono text-[0.7rem]">
          <span className="text-chart-2">[ MODE UJI ]</span> Tidak ada uang sungguhan yang dipindahkan.
        </p>
      ) : null}
    </form>
  );
}
