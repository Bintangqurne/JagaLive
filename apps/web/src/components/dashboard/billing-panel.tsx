"use client";

import { addMonths, daysLeft, formatRupiah, PLAN_DEFINITIONS } from "@jagalive/shared";
import { AlertTriangle, CheckCircle2, Check, Loader2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { checkout, confirmPayment, downgradeToFree, resumePayment } from "@/lib/dashboard/actions";
import { formatDate } from "@/lib/dashboard/format";
import { PAYMENT_METHODS, paymentMethodLabel, type PaymentMethodId } from "@/lib/billing/gateway";
import { openSnap } from "@/lib/billing/snap-client";
import { cn } from "@/lib/utils";

type Cycle = "MONTHLY" | "YEARLY";

export interface BillingPlan {
  id: string;
  name: string;
  description: string | null;
  priceMonthly: number;
  priceYearly: number;
  liveHoursQuota: number | null;
  maxChannels: number;
  aiDetection: boolean;
  logRetentionDays: number;
  analytics: boolean;
  donationFeePercent: number;
}

export interface BillingTransaction {
  id: string;
  orderId: string;
  createdAt: string;
  planName: string;
  cycle: Cycle;
  method: string | null;
  amount: number;
  status: "PENDING" | "PAID" | "FAILED" | "REFUNDED";
}

interface BillingPanelProps {
  plans: BillingPlan[];
  currentPlanName: string;
  currentCycle: Cycle;
  /** Akhir periode paket berbayar yang masih berjalan (ISO); null bila Free atau sudah lewat. */
  paidUntil: string | null;
  transactions: BillingTransaction[];
  /** midtrans = pembayaran lewat Midtrans Sandbox (popup Snap); simulated = simulasi lokal. */
  gateway: "midtrans" | "simulated";
}

const STATUS_BADGE: Record<BillingTransaction["status"], { label: string; className: string }> = {
  PAID: { label: "Lunas", className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
  PENDING: { label: "Menunggu", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  FAILED: { label: "Gagal", className: "bg-destructive/15 text-destructive" },
  REFUNDED: { label: "Dikembalikan", className: "bg-secondary text-secondary-foreground" },
};

const FREE_PLAN = PLAN_DEFINITIONS[0]!;

const price = (plan: BillingPlan, cycle: Cycle) => (cycle === "YEARLY" ? plan.priceYearly : plan.priceMonthly);

function planFeatures(plan: BillingPlan): { text: string; included: boolean }[] {
  return [
    { text: plan.liveHoursQuota === null ? "Jam live tanpa batas" : `${plan.liveHoursQuota} jam live per bulan`, included: true },
    { text: "1 channel", included: true },
    { text: "Deteksi berbasis AI", included: plan.aiDetection },
    { text: `Riwayat log ${plan.logRetentionDays} hari`, included: true },
    { text: "Analitik lanjutan", included: plan.analytics },
    { text: `Biaya donasi ${plan.donationFeePercent}%`, included: true },
  ];
}

export function BillingPanel({ plans, currentPlanName, currentCycle, paidUntil, transactions, gateway }: BillingPanelProps) {
  const router = useRouter();
  const [cycle, setCycle] = React.useState<Cycle>(currentCycle);
  const [selected, setSelected] = React.useState<BillingPlan | null>(null);
  const [method, setMethod] = React.useState<PaymentMethodId>("QRIS");
  const [paid, setPaid] = React.useState<{ orderId: string; planName: string; cycle: Cycle } | null>(null);
  const [downgradeOpen, setDowngradeOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  const remainingDays = paidUntil ? daysLeft(new Date(paidUntil), new Date()) : 0;

  /** Buka lagi popup Midtrans untuk transaksi yang belum dibayar. */
  function resume(t: BillingTransaction) {
    startTransition(async () => {
      const result = await resumePayment(t.orderId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      try {
        const outcome = await openSnap(result.snap);
        if (outcome === "error") toast.error("Pembayaran ditolak. Coba metode lain.");
        await confirm(t.orderId, { name: t.planName, cycle: t.cycle });
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Gagal membuka pembayaran.");
      }
    });
  }

  function openCheckout(plan: BillingPlan) {
    setMethod("QRIS");
    setSelected(plan);
  }

  /** Tanyakan status order ke server (Midtrans) lalu perbarui tampilan. */
  async function confirm(orderId: string, plan: { name: string; cycle: Cycle }): Promise<boolean> {
    const result = await confirmPayment(orderId);
    if (!result.ok) {
      toast.error(result.error);
      return false;
    }
    if (result.outcome === "PAID") {
      setPaid({ orderId, planName: plan.name, cycle: plan.cycle });
      router.refresh();
      return true;
    }
    if (result.outcome === "FAILED") toast.error("Pembayaran gagal atau kedaluwarsa.");
    else toast.info("Pembayaran belum selesai. Klik Cek status setelah membayar.");
    router.refresh();
    return false;
  }

  function pay() {
    if (!selected) return;
    const plan = selected;
    startTransition(async () => {
      const result = await checkout({ planId: plan.id, cycle, method });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (!result.snap) {
        setSelected(null);
        setPaid({ orderId: result.orderId, planName: plan.name, cycle });
        router.refresh();
        return;
      }
      // Dialog ditutup dulu: focus trap dialog akan memblokir klik di dalam popup Snap.
      setSelected(null);
      try {
        const outcome = await openSnap(result.snap);
        if (outcome === "error") toast.error("Pembayaran ditolak. Coba metode lain.");
        await confirm(result.orderId, { name: plan.name, cycle });
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Gagal membuka pembayaran.");
        router.refresh();
      }
    });
  }

  function downgrade() {
    startTransition(async () => {
      const result = await downgradeToFree();
      setDowngradeOpen(false);
      if (result.ok) {
        toast.success("Paket diturunkan ke Free.");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  const savings = (plan: BillingPlan) =>
    plan.priceMonthly > 0 ? Math.round((1 - plan.priceYearly / (plan.priceMonthly * 12)) * 100) : 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold">Pilih paket</h2>
          <p className="text-muted-foreground text-sm">Prabayar per periode. Naik atau turun paket kapan saja.</p>
        </div>
        <Tabs value={cycle} onValueChange={(v) => setCycle(v as Cycle)}>
          <TabsList>
            <TabsTrigger value="MONTHLY">Bulanan</TabsTrigger>
            <TabsTrigger value="YEARLY">Tahunan</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((plan) => {
          const isCurrent = plan.name === currentPlanName;
          const free = plan.priceMonthly === 0;
          const sameCycle = cycle === currentCycle;
          return (
            <Card key={plan.id} className={cn("flex flex-col", isCurrent && "border-primary")} data-testid={`plan-${plan.name.toLowerCase()}`}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-xl">{plan.name}</CardTitle>
                  {isCurrent ? <Badge>Paket aktif</Badge> : null}
                </div>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 space-y-4">
                <div>
                  <span className="text-3xl font-bold tabular-nums">{free ? "Gratis" : formatRupiah(price(plan, cycle))}</span>
                  {!free ? <span className="text-muted-foreground text-sm"> / {cycle === "YEARLY" ? "tahun" : "bulan"}</span> : null}
                  {cycle === "YEARLY" && savings(plan) > 0 ? (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400">Hemat {savings(plan)}% dibanding bulanan</p>
                  ) : null}
                </div>
                <ul className="space-y-2 text-sm">
                  {planFeatures(plan).map((f) => (
                    <li key={f.text} className={cn("flex items-center gap-2", !f.included && "text-muted-foreground line-through")}>
                      {f.included ? <Check className="size-4 shrink-0 text-emerald-500" /> : <X className="size-4 shrink-0" />}
                      {f.text}
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter>
                {free ? (
                  <Button variant="outline" className="w-full" disabled={isCurrent || pending} onClick={() => setDowngradeOpen(true)}>
                    {isCurrent ? "Paket saat ini" : "Turun ke Free"}
                  </Button>
                ) : (
                  <Button className="w-full" variant={isCurrent && sameCycle ? "outline" : "default"} onClick={() => openCheckout(plan)}>
                    {isCurrent && sameCycle ? "Perpanjang periode" : isCurrent ? "Ganti siklus tagihan" : "Pilih paket"}
                  </Button>
                )}
              </CardFooter>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Riwayat tagihan</CardTitle>
          <CardDescription>Semua transaksi pembayaran akunmu.</CardDescription>
        </CardHeader>
        <CardContent>
          {transactions.length === 0 ? (
            <p className="text-muted-foreground py-6 text-center text-sm">Belum ada transaksi.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>No. order</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead className="hidden sm:table-cell">Paket</TableHead>
                  <TableHead className="hidden md:table-cell">Metode</TableHead>
                  <TableHead className="text-right">Jumlah</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody data-testid="invoice-rows">
                {transactions.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-mono text-xs">{t.orderId}</TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(t.createdAt)}</TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {t.planName} · {t.cycle === "YEARLY" ? "Tahunan" : "Bulanan"}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {paymentMethodLabel(t.method)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatRupiah(t.amount)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Badge className={STATUS_BADGE[t.status].className}>{STATUS_BADGE[t.status].label}</Badge>
                        {t.status === "PENDING" && gateway === "midtrans" ? (
                          <Button variant="link" size="sm" className="h-auto p-0 text-xs" disabled={pending} data-testid="resume-payment" onClick={() => resume(t)}>
                            Lanjut bayar
                          </Button>
                        ) : null}
                        {t.status === "PENDING" && gateway === "midtrans" ? (
                          <Button
                            variant="link"
                            size="sm"
                            className="h-auto p-0 text-xs"
                            disabled={pending}
                            data-testid="check-status"
                            onClick={() => startTransition(async () => void (await confirm(t.orderId, { name: t.planName, cycle: t.cycle })))}
                          >
                            Cek status
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={paid !== null} onOpenChange={(open) => !open && setPaid(null)}>
        <DialogContent className="sm:max-w-md">
          {paid ? (
            <div className="flex flex-col items-center gap-3 py-4 text-center" data-testid="checkout-success">
              <CheckCircle2 className="size-12 text-emerald-500" aria-hidden="true" />
              <DialogHeader className="items-center">
                <DialogTitle>Pembayaran berhasil</DialogTitle>
                <DialogDescription>
                  Paket {paid.planName} ({paid.cycle === "YEARLY" ? "tahunan" : "bulanan"}) aktif dan kuota jam live direset. No. order{" "}
                  <span className="font-mono">{paid.orderId}</span>.
                </DialogDescription>
              </DialogHeader>
              <Button onClick={() => setPaid(null)}>Selesai</Button>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={selected !== null} onOpenChange={(open) => !open && !pending && setSelected(null)}>
        <DialogContent className="sm:max-w-md">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle>Checkout paket {selected.name}</DialogTitle>
                <DialogDescription>
                  {gateway === "midtrans"
                    ? "Pembayaran lewat Midtrans Sandbox (mode uji): tidak ada uang sungguhan yang dipindahkan."
                    : "Ini simulasi: tidak ada uang sungguhan yang dipindahkan."}
                </DialogDescription>
              </DialogHeader>
              <div className="bg-muted flex items-baseline justify-between rounded-lg px-4 py-3">
                <span className="text-sm">
                  {selected.name} · {cycle === "YEARLY" ? "Tahunan" : "Bulanan"}
                </span>
                <span className="text-lg font-semibold tabular-nums">{formatRupiah(price(selected, cycle))}</span>
              </div>
              {remainingDays > 0 && selected.name === currentPlanName ? (
                <p className="text-muted-foreground text-xs" data-testid="renew-note">
                  Masa aktif ditambah dari akhir periode sekarang, menjadi sampai{" "}
                  {formatDate(addMonths(new Date(paidUntil!), cycle === "YEARLY" ? 12 : 1).toISOString())}. Kuota jam live direset hari ini.
                </p>
              ) : null}
              {remainingDays > 0 && selected.name !== currentPlanName ? (
                <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs" data-testid="switch-warning">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" aria-hidden="true" />
                  <span>
                    Paket {currentPlanName} masih aktif {remainingDays} hari lagi (sampai {formatDate(paidUntil!)}). Paket {selected.name} berlaku begitu dibayar
                    dan sisa {remainingDays} hari itu hangus tanpa pengembalian dana.
                  </span>
                </p>
              ) : null}
              {gateway === "simulated" ? (
                <RadioGroup value={method} onValueChange={(v) => setMethod(v as PaymentMethodId)} className="gap-2">
                  {PAYMENT_METHODS.map((m) => (
                    <label
                      key={m.id}
                      htmlFor={`pay-${m.id}`}
                      className={cn("flex cursor-pointer items-start gap-3 rounded-xl border p-3", method === m.id ? "border-primary bg-primary/5" : "hover:bg-muted/40")}
                    >
                      <RadioGroupItem id={`pay-${m.id}`} value={m.id} className="mt-0.5" />
                      <span className="flex flex-col">
                        <span className="text-sm font-medium">{m.label}</span>
                        <span className="text-muted-foreground text-xs">{m.hint}</span>
                      </span>
                    </label>
                  ))}
                </RadioGroup>
              ) : (
                <p className="text-muted-foreground text-xs">Metode pembayaran (QRIS, GoPay, virtual account, dan lainnya) dipilih di jendela Midtrans berikutnya.</p>
              )}
              <DialogFooter>
                <Button variant="outline" onClick={() => setSelected(null)} disabled={pending}>
                  Batal
                </Button>
                <Button onClick={pay} disabled={pending} data-testid="pay-button">
                  {pending ? (
                    <>
                      <Loader2 className="animate-spin" />
                      Memproses pembayaran...
                    </>
                  ) : (
                    `Bayar ${formatRupiah(price(selected, cycle))}`
                  )}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={downgradeOpen}
        onOpenChange={setDowngradeOpen}
        title="Turun ke paket Free?"
        desc={`Fitur berbayar hilang, kuota jam live mengikuti paket Free (${FREE_PLAN.liveHoursQuota} jam per bulan), dan biaya donasi kembali ${FREE_PLAN.donationFeePercent}%. Pemakaian periode ini tetap dihitung.${remainingDays > 0 ? ` Berlaku sekarang juga: sisa ${remainingDays} hari paket ${currentPlanName} (sampai ${formatDate(paidUntil!)}) hangus tanpa pengembalian dana.` : ""}`}
        confirmText="Turun ke Free"
        destructive
        isLoading={pending}
        handleConfirm={downgrade}
      />
    </div>
  );
}
