"use client";

import { Check, X } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { approveFalsePositive, rejectFalsePositive } from "@/lib/admin/actions";
import type { FalsePositiveRow } from "@/lib/admin/queries";
import { formatDateTime, LAYER_LABEL } from "@/lib/dashboard/format";

export function FpQueue({ rows }: { rows: FalsePositiveRow[] }) {
  const router = useRouter();
  const [target, setTarget] = React.useState<FalsePositiveRow | null>(null);
  const [phrase, setPhrase] = React.useState("");
  const [pending, startTransition] = React.useTransition();

  function approve() {
    if (!target) return;
    startTransition(async () => {
      const result = await approveFalsePositive(target.id, phrase);
      if (result.ok) {
        toast.success(phrase.trim() ? `Disetujui. Aturan pengecualian "${phrase.trim()}" dibuat.` : "Laporan disetujui.");
        setTarget(null);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  function reject(row: FalsePositiveRow) {
    startTransition(async () => {
      const result = await rejectFalsePositive(row.id);
      if (result.ok) {
        toast.success("Laporan ditolak.");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  if (rows.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="text-muted-foreground py-12 text-center text-sm" data-testid="fp-empty">
          Tidak ada laporan yang menunggu. Kreator melaporkan salah deteksi dari halaman Log Moderasi.
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <ul className="flex flex-col gap-3" data-testid="fp-list">
        {rows.map((r) => (
          <li key={r.id}>
            <Card>
              <CardContent className="flex flex-col gap-3 pt-6 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0 space-y-2">
                  <p className="text-sm font-medium break-words">{r.message}</p>
                  <p className="text-muted-foreground font-mono text-xs break-words">dinormalisasi: {r.normalized}</p>
                  <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    <span>{r.authorName}</span>
                    <span>· {r.channelTitle}</span>
                    <span>· {formatDateTime(r.createdAt)}</span>
                    <Badge variant="outline">{LAYER_LABEL[r.layer as keyof typeof LAYER_LABEL] ?? r.layer}</Badge>
                    {r.rule ? <span className="font-mono">{r.rule}</span> : null}
                    <span>skor {r.score.toFixed(2)}</span>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    size="sm"
                    data-testid="fp-approve"
                    disabled={pending}
                    onClick={() => {
                      setPhrase("");
                      setTarget(r);
                    }}
                  >
                    <Check />
                    Setujui
                  </Button>
                  <Button size="sm" variant="outline" data-testid="fp-reject" disabled={pending} onClick={() => reject(r)}>
                    <X />
                    Tolak
                  </Button>
                </div>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>

      <Dialog open={target !== null} onOpenChange={(open) => !open && !pending && setTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Setujui laporan?</DialogTitle>
            <DialogDescription>
              Pesan ini wajar, jadi tidak seharusnya ditindak. Isi frasa di bawah bila ingin membuat aturan pengecualian (mis. &quot;slot inventory&quot;) supaya pesan serupa tidak terjaring lagi. Kosongkan untuk hanya menandai disetujui.
            </DialogDescription>
          </DialogHeader>
          <p className="bg-muted rounded-lg px-3 py-2 text-sm break-words">{target?.message}</p>
          <Input value={phrase} onChange={(e) => setPhrase(e.target.value)} placeholder="Frasa pengecualian (opsional)" aria-label="Frasa pengecualian" maxLength={80} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)} disabled={pending}>
              Batal
            </Button>
            <Button onClick={approve} disabled={pending} data-testid="fp-approve-confirm">
              {pending ? "Memproses..." : "Setujui"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
