"use client";

import { formatRupiah } from "@jagalive/shared";
import { Check, X } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { approvePayout, rejectPayout } from "@/lib/admin/actions";
import type { AdminPayoutRow } from "@/lib/admin/queries";
import { formatDate } from "@/lib/dashboard/format";

const STATUS: Record<AdminPayoutRow["status"], { label: string; className: string }> = {
  REQUESTED: { label: "Diproses", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  COMPLETED: { label: "Dicairkan", className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
  REJECTED: { label: "Ditolak", className: "bg-destructive/15 text-destructive" },
};

export function PayoutsTable({ rows }: { rows: AdminPayoutRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [target, setTarget] = React.useState<AdminPayoutRow | null>(null);
  const [reason, setReason] = React.useState("");

  function approve(row: AdminPayoutRow) {
    startTransition(async () => {
      const result = await approvePayout(row.id);
      if (result.ok) toast.success(`Penarikan ${row.userName} dicairkan (simulasi).`);
      else toast.error(result.error);
      router.refresh();
    });
  }

  function reject() {
    if (!target) return;
    startTransition(async () => {
      const result = await rejectPayout(target.id, reason);
      if (result.ok) {
        toast.success("Penarikan ditolak; saldo kreator dikembalikan.");
        setTarget(null);
        setReason("");
      } else {
        toast.error(result.error);
      }
      router.refresh();
    });
  }

  if (rows.length === 0) return <p className="text-muted-foreground py-10 text-center text-sm">Belum ada permintaan penarikan.</p>;

  return (
    <>
      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Diajukan</TableHead>
              <TableHead>Kreator</TableHead>
              <TableHead>Tujuan</TableHead>
              <TableHead className="text-right">Nominal</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-40" />
            </TableRow>
          </TableHeader>
          <TableBody data-testid="admin-payout-rows">
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="whitespace-nowrap">{formatDate(row.createdAt)}</TableCell>
                <TableCell>
                  {row.userName}
                  <span className="text-muted-foreground block text-xs">{row.userEmail}</span>
                </TableCell>
                <TableCell>{row.destination}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatRupiah(row.amount)}
                  <span className="text-muted-foreground block text-xs">diterima {formatRupiah(row.amount - row.fee)}</span>
                </TableCell>
                <TableCell>
                  <Badge className={STATUS[row.status].className}>{STATUS[row.status].label}</Badge>
                  {row.note ? <span className="text-muted-foreground block text-xs">{row.note}</span> : null}
                </TableCell>
                <TableCell>
                  {row.status === "REQUESTED" ? (
                    <div className="flex gap-2">
                      <Button size="sm" disabled={pending} onClick={() => approve(row)} data-testid="payout-approve">
                        <Check />
                        Cairkan
                      </Button>
                      <Button size="sm" variant="outline" disabled={pending} onClick={() => { setReason(""); setTarget(row); }} data-testid="payout-reject">
                        <X />
                        Tolak
                      </Button>
                    </div>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={target !== null} onOpenChange={(open) => !open && !pending && setTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tolak penarikan?</DialogTitle>
            <DialogDescription>
              Penarikan {target ? formatRupiah(target.amount) : ""} milik {target?.userName} ditolak dan saldonya dikembalikan. Alasan ditampilkan ke kreator.
            </DialogDescription>
          </DialogHeader>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Alasan penolakan (wajib)" rows={3} maxLength={200} aria-label="Alasan penolakan" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)} disabled={pending}>
              Batal
            </Button>
            <Button onClick={reject} disabled={pending || reason.trim().length < 3} data-testid="payout-reject-confirm">
              Tolak
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
