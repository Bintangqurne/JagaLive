import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AUDIT_LABEL } from "@/lib/admin/audit";
import type { AuditRow } from "@/lib/admin/queries";
import { formatDateTime } from "@/lib/dashboard/format";

/** Ringkas metadata audit menjadi teks pendek ("alasan: ...", "Free → Pro", dst). */
function describe(metadata: unknown): string {
  if (!metadata || typeof metadata !== "object") return "—";
  const entries = Object.entries(metadata as Record<string, unknown>);
  if (entries.length === 0) return "—";
  return entries
    .map(([key, value]) => {
      if (value && typeof value === "object" && "from" in value && "to" in value) {
        const v = value as { from: unknown; to: unknown };
        return `${key}: ${String(v.from)} → ${String(v.to)}`;
      }
      return `${key}: ${typeof value === "object" ? JSON.stringify(value) : String(value)}`;
    })
    .join(" · ");
}

/** `compact`: tanpa kolom Admin dan Detail, untuk kartu sempit di halaman ringkasan. */
export function AuditTable({ rows, compact = false }: { rows: AuditRow[]; compact?: boolean }) {
  if (rows.length === 0) return <p className="text-muted-foreground py-6 text-center text-sm">Belum ada aktivitas admin.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Waktu</TableHead>
          {compact ? null : <TableHead>Admin</TableHead>}
          <TableHead>Aksi</TableHead>
          <TableHead className="hidden md:table-cell">Target</TableHead>
          {compact ? null : <TableHead className="hidden lg:table-cell">Detail</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody data-testid="audit-rows">
        {rows.map((a) => (
          <TableRow key={a.id}>
            <TableCell className="whitespace-nowrap">{formatDateTime(a.createdAt)}</TableCell>
            {compact ? null : <TableCell>{a.adminName}</TableCell>}
            <TableCell className="font-medium">{AUDIT_LABEL[a.action] ?? a.action}</TableCell>
            <TableCell className="hidden max-w-[220px] truncate font-mono text-xs md:table-cell" title={a.target}>
              {a.target}
            </TableCell>
            {compact ? null : (
              <TableCell className="text-muted-foreground hidden max-w-[320px] truncate text-xs lg:table-cell" title={describe(a.metadata)}>
                {describe(a.metadata)}
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
