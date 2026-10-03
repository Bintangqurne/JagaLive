import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime, formatDurationLong, formatNumber } from "@/lib/dashboard/format";
import type { SessionSummary } from "@/lib/dashboard/queries";

export function SessionStatusBadge({ session }: { session: Pick<SessionSummary, "status" | "isSimulated"> }) {
  return session.status === "ACTIVE" ? (
    <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">Berlangsung</Badge>
  ) : (
    <Badge variant="secondary">Selesai</Badge>
  );
}

/** Daftar singkat sesi terbaru untuk halaman Ringkasan. */
export function RecentSessions({ sessions }: { sessions: SessionSummary[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Sesi</TableHead>
          <TableHead className="hidden sm:table-cell">Durasi</TableHead>
          <TableHead className="text-right">Pesan</TableHead>
          <TableHead className="text-right">Spam dihapus</TableHead>
          <TableHead className="hidden sm:table-cell">Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sessions.map((s) => (
          <TableRow key={s.id}>
            <TableCell>
              <Link href={`/dashboard/sessions/${s.id}`} className="font-medium hover:underline">
                {s.title}
              </Link>
              <div className="text-muted-foreground text-xs">{formatDateTime(s.startedAt)}</div>
            </TableCell>
            <TableCell className="hidden tabular-nums sm:table-cell">{formatDurationLong(s.durationSeconds)}</TableCell>
            <TableCell className="text-right tabular-nums">{formatNumber(s.messagesChecked)}</TableCell>
            <TableCell className="text-right tabular-nums">{formatNumber(s.spamDeleted)}</TableCell>
            <TableCell className="hidden sm:table-cell">
              <SessionStatusBadge session={s} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
