"use client";

import { Play } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { testMessage, type TestResult } from "@/lib/admin/actions";
import { LAYER_LABEL } from "@/lib/dashboard/format";

const SENSITIVITY_LABEL = { RELAXED: "Longgar", NORMAL: "Normal", STRICT: "Ketat" } as const;

const EXAMPLES = ["G4C0R maxwin hari ini, wd cepat di s l o t 777", "bro slot inventory gue penuh banget nih", "Gabung dulu t.me/promo, bonus new member 100%"];

interface Output {
  normalized: string;
  results: TestResult[];
  signals: { layer: string; rule: string; strength: number }[];
}

/** Uji pesan: jalankan mesin dengan aturan aktif saat ini pada satu pesan di tiga tingkat sensitivitas. */
export function MessageTester() {
  const [message, setMessage] = React.useState("");
  const [output, setOutput] = React.useState<Output | null>(null);
  const [pending, startTransition] = React.useTransition();

  function run(text = message) {
    startTransition(async () => {
      const result = await testMessage(text);
      if (result.ok) setOutput({ normalized: result.normalized, results: result.results, signals: result.signals });
      else toast.error(result.error);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Uji pesan</CardTitle>
        <CardDescription>Cek bagaimana aturan aktif menilai sebuah pesan sebelum atau sesudah mengubah aturan.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={3} maxLength={500} placeholder="Tempel pesan live chat di sini..." aria-label="Pesan uji" />
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => run()} disabled={pending || message.trim().length === 0} data-testid="tester-run">
            <Play />
            {pending ? "Menganalisis..." : "Analisis"}
          </Button>
          <span className="text-muted-foreground text-xs">Contoh:</span>
          {EXAMPLES.map((example) => (
            <Button
              key={example}
              variant="outline"
              size="sm"
              className="h-7 max-w-[240px] truncate text-xs"
              onClick={() => {
                setMessage(example);
                run(example);
              }}
            >
              {example}
            </Button>
          ))}
        </div>

        {output ? (
          <div className="space-y-4" data-testid="tester-output">
            <p className="text-muted-foreground font-mono text-xs break-words">dinormalisasi: {output.normalized || "—"}</p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sensitivitas</TableHead>
                  <TableHead>Ambang</TableHead>
                  <TableHead>Skor</TableHead>
                  <TableHead>Hasil</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {output.results.map((r) => (
                  <TableRow key={r.sensitivity}>
                    <TableCell>{SENSITIVITY_LABEL[r.sensitivity]}</TableCell>
                    <TableCell className="tabular-nums">{r.threshold}</TableCell>
                    <TableCell className="tabular-nums">{r.score.toFixed(2)}</TableCell>
                    <TableCell data-testid={`tester-${r.sensitivity}`}>
                      {r.isSpam ? <Badge className="bg-destructive/15 text-destructive">Spam</Badge> : <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">Aman</Badge>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {output.signals.length > 0 ? (
              <ul className="space-y-1 text-sm">
                {output.signals.map((s) => (
                  <li key={`${s.layer}-${s.rule}`} className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-xs">{s.rule}</span>
                    <span className="text-muted-foreground shrink-0 text-xs">
                      {LAYER_LABEL[s.layer as keyof typeof LAYER_LABEL] ?? s.layer} · {s.strength.toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground text-sm">Tidak ada sinyal spam pada pesan ini.</p>
            )}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
