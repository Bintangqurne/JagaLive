"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { MoreHorizontal, Package, ShieldOff, ShieldCheck, X } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableFacetedFilter } from "@/components/data-table/faceted-filter";
import { DataTableViewOptions } from "@/components/data-table/view-options";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { changeUserPlan, setUserStatus } from "@/lib/admin/actions";
import type { AdminUserRow } from "@/lib/admin/queries";
import { formatDate, formatHours } from "@/lib/dashboard/format";

interface Props {
  rows: AdminUserRow[];
  plans: { id: string; name: string }[];
  currentAdminId: string;
}

const STATUS_OPTIONS = [
  { value: "ACTIVE", label: "Aktif" },
  { value: "SUSPENDED", label: "Disuspend" },
];

const COLUMN_LABELS: Record<string, string> = {
  name: "Pengguna",
  role: "Peran",
  planName: "Paket",
  usedSeconds: "Jam live",
  sessionCount: "Sesi",
  createdAt: "Bergabung",
};

export function UsersTable({ rows, plans, currentAdminId }: Props) {
  const router = useRouter();
  const [suspendTarget, setSuspendTarget] = React.useState<AdminUserRow | null>(null);
  const [planTarget, setPlanTarget] = React.useState<AdminUserRow | null>(null);
  const [planId, setPlanId] = React.useState("");
  const [pending, startTransition] = React.useTransition();

  const planOptions = React.useMemo(() => [...new Set(rows.map((r) => r.planName))].filter((p) => p !== "—").map((p) => ({ value: p, label: p })), [rows]);

  function run(task: () => Promise<{ ok: boolean; error?: string }>, success: string, done: () => void) {
    startTransition(async () => {
      const result = await task();
      done();
      if (result.ok) {
        toast.success(success);
        router.refresh();
      } else {
        toast.error(result.error ?? "Gagal.");
      }
    });
  }

  const columns = React.useMemo<ColumnDef<AdminUserRow>[]>(
    () => [
      {
        accessorKey: "name",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Pengguna" />,
        cell: ({ row }) => (
          <div className="flex items-center gap-3">
            <Avatar className="size-8 rounded-lg">
              <AvatarImage src={row.original.image ?? undefined} alt="" />
              <AvatarFallback className="rounded-lg text-xs">{row.original.name.slice(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <div className="font-medium">{row.original.name}</div>
              <div className="text-muted-foreground truncate text-xs">{row.original.email}</div>
            </div>
          </div>
        ),
        filterFn: (row, _id, value: string) => {
          const q = value.toLowerCase();
          return row.original.name.toLowerCase().includes(q) || row.original.email.toLowerCase().includes(q);
        },
        enableHiding: false,
      },
      {
        accessorKey: "role",
        header: "Peran",
        cell: ({ row }) => <Badge variant="outline">{row.original.role === "ADMIN" ? "Admin" : "Kreator"}</Badge>,
        enableSorting: false,
      },
      {
        accessorKey: "planName",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Paket" />,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <span>{row.original.planName}</span>
            {row.original.planStatus && row.original.planStatus !== "ACTIVE" ? (
              <Badge variant="outline" className="text-xs">
                {row.original.planStatus === "PAST_DUE" ? "Menunggak" : row.original.planStatus === "CANCELED" ? "Batal" : "Trial"}
              </Badge>
            ) : null}
          </div>
        ),
        filterFn: (row, id, value: string[]) => value.includes(row.getValue(id)),
      },
      {
        accessorKey: "usedSeconds",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Jam live" />,
        cell: ({ row }) =>
          row.original.role === "ADMIN" ? (
            "—"
          ) : (
            <span className="whitespace-nowrap tabular-nums">
              {formatHours(row.original.usedSeconds)} / {row.original.quotaHours === null ? "∞" : `${row.original.quotaHours} jam`}
            </span>
          ),
      },
      {
        accessorKey: "sessionCount",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Sesi" />,
        cell: ({ row }) => <span className="tabular-nums">{row.original.sessionCount}</span>,
      },
      {
        accessorKey: "createdAt",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Bergabung" />,
        cell: ({ row }) => <span className="whitespace-nowrap">{formatDate(row.original.createdAt)}</span>,
        sortingFn: (a, b) => a.original.createdAt.localeCompare(b.original.createdAt),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) =>
          row.original.status === "ACTIVE" ? (
            <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">Aktif</Badge>
          ) : (
            <Badge className="bg-destructive/15 text-destructive">Disuspend</Badge>
          ),
        filterFn: (row, id, value: string[]) => value.includes(row.getValue(id)),
        enableSorting: false,
        enableHiding: false,
      },
      {
        id: "actions",
        cell: ({ row }) => {
          const u = row.original;
          if (u.role === "ADMIN" || u.id === currentAdminId) return null;
          return (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-8" data-testid="user-actions">
                  <MoreHorizontal />
                  <span className="sr-only">Buka menu aksi untuk {u.name}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => {
                    setPlanId("");
                    setPlanTarget(u);
                  }}
                >
                  <Package />
                  Ubah paket
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {u.status === "ACTIVE" ? (
                  <DropdownMenuItem variant="destructive" onClick={() => setSuspendTarget(u)}>
                    <ShieldOff />
                    Suspend
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onClick={() => run(() => setUserStatus(u.id, "ACTIVE"), `${u.name} diaktifkan kembali.`, () => {})}>
                    <ShieldCheck />
                    Aktifkan
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `run` hanya memakai setter stabil
    [currentAdminId],
  );

  return (
    <>
      <DataTable
        columns={columns}
        data={rows}
        getRowId={(r) => r.id}
        initialSorting={[{ id: "createdAt", desc: true }]}
        emptyText="Tidak ada pengguna."
        toolbar={(table) => {
          const filtered = table.getState().columnFilters.length > 0;
          return (
            <div className="flex items-center justify-between">
              <div className="flex flex-1 flex-col-reverse items-start gap-y-2 sm:flex-row sm:items-center sm:space-x-2">
                <Input
                  placeholder="Cari nama atau email..."
                  aria-label="Cari pengguna"
                  value={(table.getColumn("name")?.getFilterValue() as string) ?? ""}
                  onChange={(e) => table.getColumn("name")?.setFilterValue(e.target.value)}
                  className="h-8 w-[180px] lg:w-[260px]"
                />
                <div className="flex gap-x-2">
                  <DataTableFacetedFilter column={table.getColumn("status")} title="Status" options={STATUS_OPTIONS} />
                  <DataTableFacetedFilter column={table.getColumn("planName")} title="Paket" options={planOptions} />
                </div>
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

      <ConfirmDialog
        open={suspendTarget !== null}
        onOpenChange={(open) => !open && setSuspendTarget(null)}
        title={`Suspend ${suspendTarget?.name ?? ""}?`}
        desc="Pengguna tidak bisa masuk dan sesi live yang sedang berjalan langsung dihentikan. Kamu bisa mengaktifkannya kembali kapan saja."
        confirmText="Suspend"
        destructive
        isLoading={pending}
        handleConfirm={() => {
          if (suspendTarget) run(() => setUserStatus(suspendTarget.id, "SUSPENDED"), `${suspendTarget.name} disuspend.`, () => setSuspendTarget(null));
        }}
      />

      <Dialog open={planTarget !== null} onOpenChange={(open) => !open && !pending && setPlanTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Ubah paket {planTarget?.name}</DialogTitle>
            <DialogDescription>
              Paket sekarang: {planTarget?.planName}. Periode baru dimulai hari ini (1 bulan) dan kuota jam live direset. Tidak ada tagihan yang dibuat.
            </DialogDescription>
          </DialogHeader>
          <Select value={planId} onValueChange={setPlanId}>
            <SelectTrigger aria-label="Paket baru">
              <SelectValue placeholder="Pilih paket baru" />
            </SelectTrigger>
            <SelectContent>
              {plans.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPlanTarget(null)} disabled={pending}>
              Batal
            </Button>
            <Button
              disabled={!planId || pending}
              data-testid="plan-confirm"
              onClick={() => {
                if (planTarget) run(() => changeUserPlan(planTarget.id, planId), `Paket ${planTarget.name} diubah.`, () => setPlanTarget(null));
              }}
            >
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
