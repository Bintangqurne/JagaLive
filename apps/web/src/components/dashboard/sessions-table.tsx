"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { X } from "lucide-react";
import Link from "next/link";

import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { DataTableFacetedFilter } from "@/components/data-table/faceted-filter";
import { DataTableViewOptions } from "@/components/data-table/view-options";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDateTime, formatDurationLong, formatNumber } from "@/lib/dashboard/format";
import type { SessionSummary } from "@/lib/dashboard/queries";

import { SessionStatusBadge } from "./recent-sessions";

const STATUS_OPTIONS = [
  { label: "Berlangsung", value: "ACTIVE" },
  { label: "Selesai", value: "ENDED" },
];

const COLUMN_LABELS: Record<string, string> = {
  startedAt: "Mulai",
  durationSeconds: "Durasi",
  messagesChecked: "Pesan",
  spamDeleted: "Spam dihapus",
  usersTimedOut: "Timeout",
  usersBanned: "Ban",
  status: "Status",
};

const numberColumn = (id: keyof SessionSummary, title: string): ColumnDef<SessionSummary> => ({
  accessorKey: id,
  header: ({ column }) => <DataTableColumnHeader column={column} title={title} />,
  cell: ({ row }) => <span className="tabular-nums">{formatNumber(row.getValue<number>(id))}</span>,
});

const columns: ColumnDef<SessionSummary>[] = [
  {
    accessorKey: "title",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Sesi" />,
    cell: ({ row }) => (
      <Link href={`/dashboard/sessions/${row.original.id}`} className="font-medium hover:underline">
        {row.original.title}
      </Link>
    ),
    enableHiding: false,
  },
  {
    accessorKey: "startedAt",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Mulai" />,
    cell: ({ row }) => <span className="whitespace-nowrap">{formatDateTime(row.original.startedAt)}</span>,
    sortingFn: (a, b) => a.original.startedAt.localeCompare(b.original.startedAt),
  },
  {
    accessorKey: "durationSeconds",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Durasi" />,
    cell: ({ row }) => <span className="whitespace-nowrap tabular-nums">{formatDurationLong(row.original.durationSeconds)}</span>,
  },
  numberColumn("messagesChecked", "Pesan"),
  numberColumn("spamDeleted", "Spam dihapus"),
  numberColumn("usersTimedOut", "Timeout"),
  numberColumn("usersBanned", "Ban"),
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => <SessionStatusBadge session={row.original} />,
    filterFn: (row, id, value: string[]) => value.includes(row.getValue(id)),
    enableSorting: false,
  },
];

export function SessionsTable({ sessions }: { sessions: SessionSummary[] }) {
  return (
    <DataTable
      columns={columns}
      data={sessions}
      getRowId={(s) => s.id}
      initialSorting={[{ id: "startedAt", desc: true }]}
      emptyText="Belum ada sesi live."
      toolbar={(table) => {
        const filtered = table.getState().columnFilters.length > 0;
        return (
          <div className="flex items-center justify-between">
            <div className="flex flex-1 flex-col-reverse items-start gap-y-2 sm:flex-row sm:items-center sm:space-x-2">
              <Input
                placeholder="Cari judul sesi..."
                aria-label="Cari judul sesi"
                value={(table.getColumn("title")?.getFilterValue() as string) ?? ""}
                onChange={(e) => table.getColumn("title")?.setFilterValue(e.target.value)}
                className="h-8 w-[150px] lg:w-[250px]"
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
  );
}
