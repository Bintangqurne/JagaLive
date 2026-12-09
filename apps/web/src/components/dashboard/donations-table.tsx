"use client";

import { formatRupiah } from "@jagalive/shared";
import { EyeOff, Play } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/dashboard/format";
import { replayDonation } from "@/lib/donations/actions";

export interface DonationRow {
  id: string;
  donorName: string;
  amount: number;
  message: string;
  messageHidden: boolean;
  nameHidden: boolean;
  moderationReason: string | null;
  status: "PENDING" | "PAID" | "FAILED";
  isTest: boolean;
  createdAt: string;
}

const STATUS: Record<DonationRow["status"], { label: string; className: string }> = {
  PAID: { label: "Lunas", className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
  PENDING: { label: "Menunggu", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  FAILED: { label: "Gagal", className: "bg-destructive/15 text-destructive" },
};

export function DonationsTable({ rows }: { rows: DonationRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  function replay(id: string) {
    startTransition(async () => {
      const result = await replayDonation(id);
      if (result.ok) toast.success("Alert diputar ulang di overlay.");
      else toast.error(result.error);
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Donasi terbaru</CardTitle>
        <CardDescription>Pesan yang terdeteksi judol atau spam tetap menjadi alert, tetapi isinya disembunyikan. Kamu tetap bisa membacanya di sini.</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-sm">Belum ada donasi.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Waktu</TableHead>
                <TableHead>Donatur</TableHead>
                <TableHead className="text-right">Jumlah</TableHead>
                <TableHead>Pesan</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody data-testid="donation-rows">
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="whitespace-nowrap">{formatDateTime(row.createdAt)}</TableCell>
                  <TableCell>
                    {row.donorName}
                    {row.isTest ? <Badge variant="outline" className="ms-2 text-xs">uji</Badge> : null}
                    {row.nameHidden ? <Badge variant="outline" className="ms-2 text-xs">nama disamarkan</Badge> : null}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatRupiah(row.amount)}</TableCell>
                  <TableCell className="max-w-xs">
                    <span className="line-clamp-2 break-words">{row.message || "—"}</span>
                    {row.messageHidden ? (
                      <span className="text-destructive mt-1 flex items-center gap-1 text-xs" data-testid="hidden-flag">
                        <EyeOff className="size-3" aria-hidden="true" />
                        Disembunyikan{row.moderationReason ? `: ${row.moderationReason}` : ""}
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <Badge className={STATUS[row.status].className}>{STATUS[row.status].label}</Badge>
                  </TableCell>
                  <TableCell>
                    {row.status === "PAID" ? (
                      <Button variant="ghost" size="icon" className="size-8" disabled={pending} onClick={() => replay(row.id)} aria-label="Putar ulang alert" data-testid="replay-alert">
                        <Play />
                      </Button>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
