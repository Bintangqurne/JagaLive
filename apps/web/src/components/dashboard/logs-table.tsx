"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Flag, MoreHorizontal, Undo2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { DataTableFacetedFilter } from "@/components/data-table/faceted-filter";
import { DataTableViewOptions } from "@/components/data-table/view-options";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { reportFalsePositive, undoLog } from "@/lib/dashboard/actions";
import { ACTION_LABEL, formatDateTime, LAYER_LABEL } from "@/lib/dashboard/format";
import type { LogRow } from "@/lib/dashboard/queries";

const RANGES = [
  { value: "all", label: "Semua waktu", days: null },
  { value: "1", label: "24 jam terakhir", days: 1 },
  { value: "7", label: "7 hari terakhir", days: 7 },
  { value: "30", label: "30 hari terakhir", days: 30 },
] as const;

const ACTION_OPTIONS = Object.entries(ACTION_LABEL).map(([value, label]) => ({ value, label }));
const LAYER_OPTIONS = Object.entries(LAYER_LABEL).map(([value, label]) => ({ value, label }));

const COLUMN_LABELS: Record<string, string> = {
  createdAt: "Waktu",
  authorName: "Pengirim",
  message: "Pesan",
  layer: "Layer",
  rule: "Aturan",
  score: "Skor",
  action: "Tindakan",
};

const ACTION_TONE: Record<LogRow["action"], string> = {
  FLAG: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  DELETE: "bg-secondary text-secondary-foreground",
  TIMEOUT: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
  BAN: "bg-destructive/15 text-destructive",
};

interface PendingAction {
  kind: "undo" | "report";
  row: LogRow;
}

const arrayFilter = (row: { getValue: (id: string) => unknown }, id: string, value: string[]) =>
  value.includes(row.getValue(id) as string);

export function LogsTable({ rows, initialSessionId }: { rows: LogRow[]; initialSessionId?: string }) {
  const router = useRouter();
  const [range, setRange] = React.useState<(typeof RANGES)[number]["value"]>("all");
  const [pending, setPending] = React.useState<PendingAction | null>(null);
  const [busy, startTransition] = React.useTransition();

  const sessionOptions = React.useMemo(() => {
    const seen = new Map<string, string>();
    for (const r of rows) if (!seen.has(r.sessionId)) seen.set(r.sessionId, r.sessionTitle);
    return [...seen].map(([value, label]) => ({ value, label }));
  }, [rows]);

  // Batas waktu dihitung saat rentang dipilih (bukan saat render) agar render tetap murni.
  const [sinceMs, setSinceMs] = React.useState<number | null>(null);
  const data = React.useMemo(
    () => (sinceMs === null ? rows : rows.filter((r) => new Date(r.createdAt).getTime() >= sinceMs)),
    [rows, sinceMs],
  );

  function changeRange(value: (typeof RANGES)[number]["value"]) {
    const days = RANGES.find((r) => r.value === value)?.days;
    setRange(value);
    setSinceMs(days ? Date.now() - days * 86_400_000 : null);
  }

  function run(action: PendingAction) {
    startTransition(async () => {
      const result = action.kind === "undo" ? await undoLog(action.row.id) : await reportFalsePositive(action.row.id);
      if (result.ok) {
        toast.success(
          action.kind === "undo"
            ? action.row.action === "BAN"
              ? "Ban dicabut."
              : "Tindakan dibatalkan."
            : "Laporan terkirim. Tindakan dibatalkan dan menunggu tinjauan admin.",
        );
        setPending(null);
        router.refresh();
      } else {
        toast.error(result.error);
        setPending(null);
      }
    });
  }

  const columns = React.useMemo<ColumnDef<LogRow>[]>(
    () => [
      {
        accessorKey: "createdAt",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Waktu" />,
        cell: ({ row }) => <span className="whitespace-nowrap">{formatDateTime(row.original.createdAt)}</span>,
        sortingFn: (a, b) => a.original.createdAt.localeCompare(b.original.createdAt),
      },
      {
        accessorKey: "authorName",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Pengirim" />,
        cell: ({ row }) => <span className="font-medium whitespace-nowrap">{row.original.authorName}</span>,
      },
      {
        accessorKey: "message",
        header: "Pesan",
        cell: ({ row }) => (
          <span className={row.original.undone ? "text-muted-foreground line-clamp-2 max-w-[320px]" : "line-clamp-2 max-w-[320px]"} title={row.original.message}>
            {row.original.message}
          </span>
        ),
        filterFn: (row, _id, value: string) => {
          const q = value.toLowerCase();
          const r = row.original;
          return [r.message, r.authorName, r.rule ?? ""].some((text) => text.toLowerCase().includes(q));
        },
        enableSorting: false,
        enableHiding: false,
      },
      {
        id: "layer",
        accessorFn: (r) => r.layer,
        header: "Layer",
        cell: ({ row }) => <Badge variant="outline">{LAYER_LABEL[row.original.layer]}</Badge>,
        filterFn: arrayFilter,
        enableSorting: false,
      },
      {
        id: "rule",
        accessorFn: (r) => r.rule ?? "",
        header: "Aturan",
        cell: ({ row }) =>
          row.original.rule ? (
            <span className="block max-w-[180px] truncate font-mono text-xs" title={row.original.rule}>
              {row.original.rule}
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
        enableSorting: false,
      },
      {
        accessorKey: "score",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Skor" />,
        cell: ({ row }) => <span className="tabular-nums">{row.original.score.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>,
      },
      {
        id: "action",
        accessorFn: (r) => r.action,
        header: "Tindakan",
        cell: ({ row }) => (
          <div className="flex flex-wrap items-center gap-1">
            <Badge className={row.original.undone ? "line-through opacity-60 " + ACTION_TONE[row.original.action] : ACTION_TONE[row.original.action]}>
              {ACTION_LABEL[row.original.action]}
            </Badge>
            {row.original.undone ? <Badge variant="outline">Dibatalkan</Badge> : null}
            {row.original.actionStatus === "APPLIED" ? <Badge variant="outline">Dijalankan di YouTube</Badge> : null}
            {row.original.actionStatus === "FAILED" ? (
              <Badge variant="outline" className="border-destructive/50 text-destructive" title={row.original.actionError ?? undefined}>
                Gagal di YouTube
              </Badge>
            ) : null}
            {row.original.actionStatus === "PENDING" ? <Badge variant="outline">Menunggu dikirim</Badge> : null}
            {row.original.unbanStatus === "APPLIED" ? <Badge variant="outline">Ban dicabut di YouTube</Badge> : null}
            {row.original.unbanStatus === "PENDING" ? <Badge variant="outline">Mencabut ban…</Badge> : null}
            {row.original.unbanStatus === "FAILED" ? (
              <Badge variant="outline" className="border-destructive/50 text-destructive" title={row.original.unbanError ?? undefined}>
                Gagal mencabut ban
              </Badge>
            ) : null}
            {row.original.fpStatus === "PENDING" ? <Badge variant="outline">Dilaporkan</Badge> : null}
            {row.original.fpStatus === "APPROVED" ? <Badge variant="outline">Laporan disetujui</Badge> : null}
            {row.original.fpStatus === "REJECTED" ? <Badge variant="outline">Laporan ditolak</Badge> : null}
          </div>
        ),
        filterFn: arrayFilter,
        enableSorting: false,
      },
      {
        id: "sessionId",
        accessorFn: (r) => r.sessionId,
        header: "Sesi",
        filterFn: arrayFilter,
        enableHiding: false,
      },
      {
        id: "actions",
        cell: ({ row }) => {
          const r = row.original;
          const canUndo = !r.undone;
          const canReport = r.layer !== "MANUAL" && r.fpStatus === "NONE";
          if (!canUndo && !canReport) return null;
          return (
            // modal={false}: menu yang membuka dialog konfirmasi bila modal meninggalkan pointer-events:none di body.
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-8" data-testid="row-actions">
                  <MoreHorizontal />
                  <span className="sr-only">Buka menu aksi</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canUndo ? (
                  <DropdownMenuItem onClick={() => setPending({ kind: "undo", row: r })}>
                    <Undo2 />
                    {r.action === "BAN" ? "Unban" : "Batalkan tindakan"}
                  </DropdownMenuItem>
                ) : null}
                {canUndo && canReport ? <DropdownMenuSeparator /> : null}
                {canReport ? (
                  <DropdownMenuItem onClick={() => setPending({ kind: "report", row: r })}>
                    <Flag />
                    Laporkan salah deteksi
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    [],
  );

  return (
    <>
      <DataTable
        columns={columns}
        // Kolom sesi hanya dipakai untuk filter, jadi tidak ditampilkan.
        initialColumnVisibility={{ sessionId: false }}
        data={data}
        getRowId={(r) => r.id}
        initialSorting={[{ id: "createdAt", desc: true }]}
        initialColumnFilters={initialSessionId ? [{ id: "sessionId", value: [initialSessionId] }] : []}
        emptyText="Tidak ada log yang cocok dengan filter."
        toolbar={(table) => {
          const filtered = table.getState().columnFilters.length > 0 || range !== "all";
          return (
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-1 flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <Input
                  placeholder="Cari pesan, pengirim, atau aturan..."
                  aria-label="Cari log"
                  value={(table.getColumn("message")?.getFilterValue() as string) ?? ""}
                  onChange={(e) => table.getColumn("message")?.setFilterValue(e.target.value)}
                  className="h-8 w-full sm:w-[260px]"
                />
                <Select value={range} onValueChange={(v) => changeRange(v as typeof range)}>
                  <SelectTrigger className="h-8 w-[160px]" aria-label="Rentang tanggal">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {RANGES.map((r) => (
                      <SelectItem key={r.value} value={r.value}>
                        {r.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <DataTableFacetedFilter column={table.getColumn("sessionId")} title="Sesi" options={sessionOptions} />
                <DataTableFacetedFilter column={table.getColumn("action")} title="Tindakan" options={ACTION_OPTIONS} />
                <DataTableFacetedFilter column={table.getColumn("layer")} title="Layer" options={LAYER_OPTIONS} />
                {filtered ? (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      table.resetColumnFilters();
                      changeRange("all");
                    }}
                    className="h-8 px-2 lg:px-3"
                  >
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
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        title={pending?.kind === "report" ? "Laporkan salah deteksi?" : pending?.row.action === "BAN" ? "Cabut ban?" : "Batalkan tindakan?"}
        desc={
          pending?.kind === "report"
            ? `Pesan dari ${pending.row.authorName} akan dianggap bukan spam. Tindakannya dibatalkan dan laporan masuk antrean tinjauan admin untuk memperbaiki aturan deteksi.`
            : pending
              ? pending.row.actionStatus === "SIMULATED"
                ? `Tindakan "${ACTION_LABEL[pending.row.action]}" terhadap ${pending.row.authorName} dibatalkan. Pada YouTube sungguhan, ban atau timeout juga dicabut.`
                : `Tindakan "${ACTION_LABEL[pending.row.action]}" terhadap ${pending.row.authorName} dibatalkan. Timeout atau ban dicabut di YouTube dalam beberapa detik selama bot berjalan; pesan yang sudah dihapus tidak bisa dikembalikan.`
              : ""
        }
        confirmText={pending?.kind === "report" ? "Laporkan" : pending?.row.action === "BAN" ? "Unban" : "Batalkan tindakan"}
        isLoading={busy}
        handleConfirm={() => pending && run(pending)}
      />
    </>
  );
}
