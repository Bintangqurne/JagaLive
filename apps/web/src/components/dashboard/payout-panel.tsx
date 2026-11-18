"use client";

import { formatRupiah } from "@jagalive/shared";
import { Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/dashboard/format";
import { MIN_PAYOUT, PAYOUT_FEE, type Balance } from "@/lib/donations/balance";
import { requestPayout } from "@/lib/donations/payout-actions";
import { PAYOUT_PROVIDERS } from "@/lib/donations/payout-schemas";

export interface PayoutRow {
  id: string;
  amount: number;
  fee: number;
  destination: string;
  status: "REQUESTED" | "COMPLETED" | "REJECTED";
  note: string | null;
  createdAt: string;
}

const STATUS: Record<PayoutRow["status"], { label: string; className: string }> = {
  REQUESTED: { label: "Diproses", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  COMPLETED: { label: "Dicairkan", className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
  REJECTED: { label: "Ditolak", className: "bg-destructive/15 text-destructive" },
};

export function PayoutPanel({ balance, payouts, planName, feePercent }: { balance: Balance; payouts: PayoutRow[]; planName: string; feePercent: number }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [provider, setProvider] = React.useState<string>("");
  const [accountName, setAccountName] = React.useState("");
  const [accountNumber, setAccountNumber] = React.useState("");
  const [amount, setAmount] = React.useState(String(MIN_PAYOUT));

  function submit(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await requestPayout({
        provider: provider as (typeof PAYOUT_PROVIDERS)[number],
        accountName,
        accountNumber,
        amount: Number(amount),
      });
      if (result.ok) {
        toast.success("Penarikan diajukan. Menunggu persetujuan admin (simulasi).");
        setAccountNumber("");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Wallet className="size-5" aria-hidden="true" />
          Saldo & penarikan
        </CardTitle>
        <CardDescription>
          Simulasi: tidak ada transfer uang sungguhan. Biaya platform paket {planName} {feePercent}% dari donasi (dikunci saat donasi lunas), biaya penarikan {formatRupiah(PAYOUT_FEE)}.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="grid gap-3 sm:grid-cols-4" data-testid="balance-summary">
          <Stat label="Saldo tersedia" value={formatRupiah(balance.available)} testId="balance-available" strong />
          <Stat label="Total donasi" value={formatRupiah(balance.gross)} testId="balance-gross" />
          <Stat label="Biaya platform" value={formatRupiah(balance.platformFee)} testId="balance-fee" />
          <Stat label="Sudah ditarik / diproses" value={formatRupiah(balance.completed + balance.requested)} testId="balance-withdrawn" />
        </div>

        <form onSubmit={submit}>
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="payout-provider">Bank / e-wallet</FieldLabel>
                <Select value={provider} onValueChange={setProvider}>
                  <SelectTrigger id="payout-provider" aria-label="Bank atau e-wallet" data-testid="payout-provider">
                    <SelectValue placeholder="Pilih tujuan" />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYOUT_PROVIDERS.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="payout-name">Nama pemilik</FieldLabel>
                <Input id="payout-name" value={accountName} onChange={(e) => setAccountName(e.target.value)} maxLength={40} />
              </Field>
              <Field>
                <FieldLabel htmlFor="payout-number">Nomor rekening / e-wallet</FieldLabel>
                <Input id="payout-number" inputMode="numeric" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} maxLength={20} autoComplete="off" />
                <FieldDescription>Hanya 4 digit terakhir yang disimpan.</FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="payout-amount">Nominal (Rp)</FieldLabel>
                <Input id="payout-amount" type="number" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
                <FieldDescription>Minimal {formatRupiah(MIN_PAYOUT)}. Kamu menerima nominal dikurangi biaya penarikan.</FieldDescription>
              </Field>
            </div>
            <div>
              <Button type="submit" disabled={pending} data-testid="payout-submit">
                Ajukan penarikan
              </Button>
            </div>
          </FieldGroup>
        </form>

        {payouts.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Diajukan</TableHead>
                <TableHead>Tujuan</TableHead>
                <TableHead className="text-right">Nominal</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody data-testid="payout-rows">
              {payouts.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="whitespace-nowrap">{formatDate(p.createdAt)}</TableCell>
                  <TableCell>{p.destination}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatRupiah(p.amount)}</TableCell>
                  <TableCell>
                    <Badge className={STATUS[p.status].className}>{STATUS[p.status].label}</Badge>
                    {p.status === "REJECTED" && p.note ? <p className="text-muted-foreground mt-1 text-xs">{p.note}</p> : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Stat({ label, value, testId, strong }: { label: string; value: string; testId: string; strong?: boolean }) {
  return (
    <div className="bg-muted/40 rounded-xl px-4 py-3">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className={strong ? "text-xl font-semibold tabular-nums" : "text-lg tabular-nums"} data-testid={testId}>
        {value}
      </p>
    </div>
  );
}
