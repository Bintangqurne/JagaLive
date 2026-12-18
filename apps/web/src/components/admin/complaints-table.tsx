"use client";

import { MessageSquareReply } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { STATUS_CLASS } from "@/components/dashboard/complaint-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { updateComplaint } from "@/lib/admin/actions";
import type { AdminComplaintRow } from "@/lib/admin/queries";
import { CATEGORY_LABEL, CATEGORY_SHORT, COMPLAINT_STATUSES, STATUS_LABEL, type ComplaintStatus } from "@/lib/complaints/schemas";
import { formatDate } from "@/lib/dashboard/format";

type Filter = "ACTIVE" | "ALL" | ComplaintStatus;

export function ComplaintsTable({ rows }: { rows: AdminComplaintRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [filter, setFilter] = React.useState<Filter>("ACTIVE");
  const [target, setTarget] = React.useState<AdminComplaintRow | null>(null);
  const [status, setStatus] = React.useState<ComplaintStatus>("IN_PROGRESS");
  const [reply, setReply] = React.useState("");

  const visible = rows.filter((r) => (filter === "ALL" ? true : filter === "ACTIVE" ? r.status !== "RESOLVED" : r.status === filter));
  const count = (s: ComplaintStatus) => rows.filter((r) => r.status === s).length;

  function open(row: AdminComplaintRow) {
    setTarget(row);
    setStatus(row.status === "OPEN" ? "IN_PROGRESS" : row.status);
    setReply("");
  }

  function save() {
    if (!target) return;
    startTransition(async () => {
      const result = await updateComplaint(target.id, { status, reply });
      if (result.ok) {
        toast.success(`Pengaduan ditandai "${STATUS_LABEL[status]}".`);
        setTarget(null);
      } else {
        toast.error(result.error);
      }
      router.refresh();
    });
  }

  return (
    <>
      <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="ACTIVE">Perlu ditangani ({count("OPEN") + count("IN_PROGRESS")})</TabsTrigger>
          <TabsTrigger value="OPEN">Baru ({count("OPEN")})</TabsTrigger>
          <TabsTrigger value="IN_PROGRESS">Diproses ({count("IN_PROGRESS")})</TabsTrigger>
          <TabsTrigger value="RESOLVED">Selesai ({count("RESOLVED")})</TabsTrigger>
          <TabsTrigger value="ALL">Semua ({rows.length})</TabsTrigger>
        </TabsList>
      </Tabs>

      {visible.length === 0 ? (
        <p className="text-muted-foreground py-10 text-center text-sm">Tidak ada pengaduan di daftar ini.</p>
      ) : (
        <div className="rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Masuk</TableHead>
                <TableHead>Kreator</TableHead>
                <TableHead>Jenis</TableHead>
                <TableHead className="min-w-64">Pengaduan</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-28" />
              </TableRow>
            </TableHeader>
            <TableBody data-testid="admin-complaint-rows">
              {visible.map((row) => (
                <TableRow key={row.id} className="align-top">
                  <TableCell className="whitespace-nowrap">{formatDate(row.createdAt)}</TableCell>
                  <TableCell>
                    {row.userName}
                    <span className="text-muted-foreground block text-xs">{row.userEmail}</span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{CATEGORY_SHORT[row.category]}</TableCell>
                  <TableCell className="whitespace-normal">
                    <span className="font-medium break-words">{row.subject}</span>
                    <span className="text-muted-foreground line-clamp-2 block text-xs break-words">{row.message}</span>
                    {row.adminReply ? <span className="text-primary mt-1 block text-xs break-words">Balasan: {row.adminReply}</span> : null}
                  </TableCell>
                  <TableCell>
                    <Badge className={STATUS_CLASS[row.status]}>{STATUS_LABEL[row.status]}</Badge>
                  </TableCell>
                  <TableCell>
                    <Button size="sm" variant="outline" disabled={pending} onClick={() => open(row)} data-testid="complaint-open">
                      <MessageSquareReply />
                      Tangani
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={target !== null} onOpenChange={(o) => !o && !pending && setTarget(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="break-words">{target?.subject}</DialogTitle>
            <DialogDescription>
              {target ? `${CATEGORY_LABEL[target.category]} · dari ${target.userName} · ${formatDate(target.createdAt)}` : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="bg-muted/40 max-h-48 overflow-y-auto rounded-md border p-3 text-sm break-words whitespace-pre-line">{target?.message}</div>
          {target?.link ? (
            <a href={target.link} target="_blank" rel="noopener noreferrer" className="text-primary truncate text-xs underline-offset-2 hover:underline">
              {target.link}
            </a>
          ) : null}
          {target?.adminReply ? <p className="text-muted-foreground text-xs break-words">Balasan sebelumnya: {target.adminReply}</p> : null}
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="complaint-status">Status</FieldLabel>
              <Select value={status} onValueChange={(v) => setStatus(v as ComplaintStatus)}>
                <SelectTrigger id="complaint-status" className="w-full" data-testid="complaint-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COMPLAINT_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {STATUS_LABEL[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="complaint-reply">Balasan untuk kreator (opsional)</FieldLabel>
              <Textarea id="complaint-reply" value={reply} onChange={(e) => setReply(e.target.value)} rows={3} maxLength={1000} placeholder="Contoh: Terima kasih, kata itu sudah kami tambahkan ke daftar pengecualian." />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)} disabled={pending}>
              Batal
            </Button>
            <Button onClick={save} disabled={pending} data-testid="complaint-save">
              {pending ? "Menyimpan..." : "Simpan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
