"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { MoreHorizontal, Undo2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableFacetedFilter } from "@/components/data-table/faceted-filter";
import { DataTableViewOptions } from "@/components/data-table/view-options";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { refundTransaction } from "@/lib/admin/actions";
import type { AdminTransactionRow } from "@/lib/admin/queries";
import { PAYMENT_METHODS } from "@/lib/billing/gateway";
import { formatDateTime } from "@/lib/dashboard/format";
import { formatRupiah } from "@jagalive/shared";

const STATUS: Record<AdminTransactionRow["status"], { label: string; className: string }> = {
  PAID: { label: "Lunas", className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
  PENDING: { label: "Menunggu", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  FAILED: { label: "Gagal", className: "bg-destructive/15 text-destructive" },
  REFUNDED: { label: "Dikembalikan", className: "bg-secondary text-secondary-foreground" },
};
const STATUS_OPTIONS = Object.entries(STATUS).map(([value, { label }]) => ({ value, label }));

export function TransactionStatusBadge({ status }: { status: AdminTransactionRow["status"] }) {
  return <Badge className={STATUS[status].className}>{STATUS[status].label}</Badge>;
}

const COLUMN_LABELS: Record<string, string> = {
  createdAt: "Tanggal",
  orderId: "No. order",
  userName: "Pengguna",
  planName: "Paket",
  method: "Metode",
  amount: "Jumlah",
};

export function TransactionsTable({ rows }: { rows: AdminTransactionRow[] }) {
  const router = useRouter();
  const [target, setTarget] = React.useState<AdminTransactionRow | null>(null);
  const [reason, setReason] = React.useState("");
  const [pending, startTransition] = React.useTransition();

  function refund() {
    if (!target) return;
    startTransition(async () => {
      const result = await refundTransaction(target.id, reason);
      if (result.ok) {
        toast.success(`Transaksi ${target.orderId} di-refund.`);
        setTarget(null);
        setReason("");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  const columns = React.useMemo<ColumnDef<AdminTransactionRow>[]>(
    () => [
      {
        accessorKey: "createdAt",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Tanggal" />,
        cell: ({ row }) => <span className="whitespace-nowrap">{formatDateTime(row.original.createdAt)}</span>,
        sortingFn: (a, b) => a.original.createdAt.localeCompare(b.original.createdAt),
      },
      {
        accessorKey: "orderId",
        header: "No. order",
        cell: ({ row }) => <span className="font-mono text-xs">{row.original.orderId}</span>,
        enableSorting: false,
      },
      {
        accessorKey: "userName",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Pengguna" />,
        cell: ({ row }) => (
          <div>
            <div className="font-medium">{row.original.userName}</div>
            <div className="text-muted-foreground text-xs">{row.original.userEmail}</div>
          </div>
        ),
        filterFn: (row, _id, value: string) => {
          const q = value.toLowerCase();
          const r = row.original;
          return [r.userName, r.userEmail, r.orderId].some((t) => t.toLowerCase().includes(q));
        },
      },
      {
        id: "planName",
        accessorFn: (r) => `${r.planName} · ${r.cycle === "YEARLY" ? "Tahunan" : "Bulanan"}`,
        header: "Paket",
        enableSorting: false,
      },
      {
        id: "method",
        accessorFn: (r) => PAYMENT_METHODS.find((m) => m.id === r.method)?.label ?? r.method ?? "—",
        header: "Metode",
        enableSorting: false,
      },
      {
        accessorKey: "amount",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Jumlah" />,
        cell: ({ row }) => <span className="tabular-nums">{formatRupiah(row.original.amount)}</span>,
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <TransactionStatusBadge status={row.original.status} />,
        filterFn: (row, id, value: string[]) => value.includes(row.getValue(id)),
        enableSorting: false,
        enableHiding: false,
      },
      {
        id: "actions",
        cell: ({ row }) =>
          row.original.status === "PAID" ? (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-8" data-testid="tx-actions">
                  <MoreHorizontal />
                  <span className="sr-only">Buka menu aksi</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setTarget(row.original)}>
                  <Undo2 />
                  Refund
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null,
      },
    ],
    [],
  );

  return (
    <>
      <DataTable
        columns={columns}
        data={rows}
        getRowId={(r) => r.id}
        initialSorting={[{ id: "createdAt", desc: true }]}
        emptyText="Tidak ada transaksi."
        toolbar={(table) => {
          const filtered = table.getState().columnFilters.length > 0;
          return (
            <div className="flex items-center justify-between">
              <div className="flex flex-1 flex-col-reverse items-start gap-y-2 sm:flex-row sm:items-center sm:space-x-2">
                <Input
                  placeholder="Cari pengguna atau no. order..."
                  aria-label="Cari transaksi"
                  value={(table.getColumn("userName")?.getFilterValue() as string) ?? ""}
                  onChange={(e) => table.getColumn("userName")?.setFilterValue(e.target.value)}
                  className="h-8 w-[180px] lg:w-[280px]"
                />
                <DataTableFacetedFilter column={table.getColumn("status")} title="Status" options={STATUS_OPTIONS} />
                {filtered ? (
                  <Button variant="ghost" onClick={() => table.resetColumnFilters()} className="h-8 px-2 lg:px-3">
                    Atur ulang
                    <X className="ml-2 h-4 w-4" />
                  </Button>
                ) : null}
              </div>
              <DataTableViewOptions table={table} labels={COLUMN_LABELS} />
            </div>
          );
        }}
      />

      <Dialog open={target !== null} onOpenChange={(open) => !open && !pending && setTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Refund transaksi?</DialogTitle>
            <DialogDescription>
              {target ? `${target.orderId} · ${target.userName} · ${formatRupiah(target.amount)}. ` : ""}
              Ini simulasi: status berubah jadi Dikembalikan. Paket pengguna tidak ikut berubah, ubah di halaman Pengguna bila perlu.
            </DialogDescription>
          </DialogHeader>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Alasan refund (wajib)" rows={3} maxLength={200} aria-label="Alasan refund" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)} disabled={pending}>
              Batal
            </Button>
            <Button onClick={refund} disabled={pending || reason.trim().length < 3} data-testid="refund-confirm">
              {pending ? "Memproses..." : "Refund"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
