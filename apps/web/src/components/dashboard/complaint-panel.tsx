"use client";

import { MessageSquareWarning, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { submitComplaint } from "@/lib/complaints/actions";
import { CATEGORY_LABEL, COMPLAINT_CATEGORIES, STATUS_LABEL, type ComplaintCategory, type ComplaintStatus } from "@/lib/complaints/schemas";
import { formatDate } from "@/lib/dashboard/format";

export interface ComplaintRow {
  id: string;
  category: ComplaintCategory;
  subject: string;
  message: string;
  link: string | null;
  status: ComplaintStatus;
  adminReply: string | null;
  createdAt: string;
}

export const STATUS_CLASS: Record<ComplaintStatus, string> = {
  OPEN: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  IN_PROGRESS: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  RESOLVED: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
};

export function ComplaintPanel({ rows, initialCategory, initialLink }: { rows: ComplaintRow[]; initialCategory?: ComplaintCategory; initialLink?: string }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [category, setCategory] = React.useState<string>(initialCategory ?? "");
  const [subject, setSubject] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [link, setLink] = React.useState(initialLink ?? "");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await submitComplaint({ category: category as ComplaintCategory, subject, message, link });
      if (result.ok) {
        toast.success("Pengaduan terkirim. Tim JagaLive akan meninjaunya.");
        setSubject("");
        setMessage("");
        setLink("");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <MessageSquareWarning className="size-5" />
            Kirim pengaduan
          </CardTitle>
          <CardDescription>Laporkan pesan wajar yang ikut terhapus, spam yang lolos, error, atau masalah tagihan.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} data-testid="complaint-form">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="complaint-category">Jenis masalah</FieldLabel>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger id="complaint-category" aria-label="Jenis masalah" data-testid="complaint-category" className="w-full">
                    <SelectValue placeholder="Pilih jenis masalah" />
                  </SelectTrigger>
                  <SelectContent>
                    {COMPLAINT_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {CATEGORY_LABEL[c]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="complaint-subject">Judul</FieldLabel>
                <Input id="complaint-subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} placeholder="Contoh: Komentar penonton soal game slot ikut dihapus" />
              </Field>
              <Field>
                <FieldLabel htmlFor="complaint-message">Ceritakan masalahnya</FieldLabel>
                <Textarea
                  id="complaint-message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={5}
                  maxLength={2000}
                  placeholder="Tulis isi pesan yang salah ditindak, kapan terjadi, dan apa yang kamu harapkan."
                />
                <FieldDescription>{message.trim().length}/2000 karakter, minimal 15.</FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="complaint-link">Link terkait (opsional)</FieldLabel>
                <Input id="complaint-link" type="url" value={link} onChange={(e) => setLink(e.target.value)} maxLength={300} placeholder="https://youtube.com/watch?v=..." />
              </Field>
              <Button type="submit" disabled={pending || !category} data-testid="complaint-submit">
                <Send />
                {pending ? "Mengirim..." : "Kirim pengaduan"}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Riwayat pengaduan</CardTitle>
          <CardDescription>Status dan balasan dari tim JagaLive.</CardDescription>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="text-muted-foreground py-10 text-center text-sm">Belum ada pengaduan.</p>
          ) : (
            <ul className="flex flex-col gap-3" data-testid="complaint-history">
              {rows.map((row) => (
                <li key={row.id} className="rounded-lg border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium break-words">{row.subject}</p>
                      <p className="text-muted-foreground text-xs">
                        {CATEGORY_LABEL[row.category]} · {formatDate(row.createdAt)}
                      </p>
                    </div>
                    <Badge className={STATUS_CLASS[row.status]}>{STATUS_LABEL[row.status]}</Badge>
                  </div>
                  <p className="text-muted-foreground mt-2 text-sm break-words whitespace-pre-line">{row.message}</p>
                  {row.link ? (
                    <a href={row.link} target="_blank" rel="noopener noreferrer" className="text-primary mt-1 block truncate text-xs underline-offset-2 hover:underline">
                      {row.link}
                    </a>
                  ) : null}
                  {row.adminReply ? (
                    <div className="border-primary/40 bg-primary/5 mt-3 border-l-2 px-3 py-2 text-sm">
                      <span className="text-primary block font-mono text-[11px] tracking-widest uppercase">Balasan tim</span>
                      <span className="break-words whitespace-pre-line">{row.adminReply}</span>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
