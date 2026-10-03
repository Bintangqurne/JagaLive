"use client";

import { AlertTriangle, CheckCircle2, Loader2, ShieldAlert } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/marketing/ui/badge";
import { Button } from "@/components/marketing/ui/button";
import { Card } from "@/components/marketing/ui/card";
import { cn } from "@/lib/utils";

/** Bentuk respons POST /api/detect. */
export interface DetectResponse {
  isSpam: boolean;
  score: number;
  layer: string | null;
  matchedRule: string | null;
  normalized: string;
  threshold: number;
  signals: { layer: string; rule: string; strength: number }[];
}

const EXAMPLES = [
  "G4C0R b4ng s1t3 s10t m4xw1n h4ri ini!!",
  "daftar di bit . ly/rajaslot88 bonus new member 100%",
  "slot inventory aku penuh nih bang",
  "makasih udah live malam ini kak, seru banget",
];

const LAYER_LABEL: Record<string, string> = {
  KEYWORD: "Kata kunci",
  REGEX: "Pola regex",
  LINK: "Tautan/domain",
  AI: "Model AI",
  REPUTATION: "Reputasi akun",
};

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; result: DetectResponse }
  | { status: "error"; message: string };

export default function LiveDemo() {
  const [message, setMessage] = useState(EXAMPLES[0]!);
  const [state, setState] = useState<State>({ status: "idle" });

  async function check(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setState({ status: "loading" });
    try {
      const res = await fetch("/api/detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed }),
      });
      if (res.status === 429) throw new Error("Terlalu banyak percobaan. Coba lagi sebentar lagi.");
      if (!res.ok) throw new Error("Engine deteksi belum dapat dihubungi.");
      setState({ status: "done", result: (await res.json()) as DetectResponse });
    } catch (error) {
      setState({ status: "error", message: error instanceof Error ? error.message : "Terjadi kesalahan." });
    }
  }

  return (
    <section id="demo" className="container-marketing section-padding scroll-mt-20">
      <div className="mx-auto mb-10 max-w-3xl space-y-4 text-balance lg:mb-15 lg:text-center">
        <h2 className="text-4xxl leading-none tracking-tight text-balance md:text-5xl lg:text-6xl">
          Coba sendiri: <span className="text-gradient">judol atau bukan?</span>
        </h2>
        <p className="text-muted-foreground leading-snug md:text-lg lg:text-xl">
          Ketik pesan, samarkan sekreatif mungkin. Ini engine yang sama dengan yang bekerja saat kamu live.
        </p>
      </div>

      <Card className="dark:to-muted/30 dark:via-muted/10 to-background via-card from-card mx-auto max-w-3xl bg-gradient-to-t p-5 sm:p-6 dark:from-transparent">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void check(message);
          }}
          className="space-y-4"
        >
          <label htmlFor="demo-message" className="text-sm font-medium">
            Pesan live chat
          </label>
          <textarea
            id="demo-message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={500}
            rows={3}
            className="border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 w-full resize-none rounded-md border bg-transparent px-3 py-2 text-base shadow-xs outline-none focus-visible:ring-[3px]"
            placeholder="Contoh: G4C0R b4ng s1t3 s10t m4xw1n"
          />

          <div className="flex flex-wrap gap-2" aria-label="Contoh pesan">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => {
                  setMessage(example);
                  void check(example);
                }}
                className="hover:bg-accent text-muted-foreground max-w-full truncate rounded-full border px-3 py-1 text-xs transition-colors"
              >
                {example}
              </button>
            ))}
          </div>

          <Button type="submit" disabled={state.status === "loading" || !message.trim()}>
            {state.status === "loading" && <Loader2 className="animate-spin" />}
            Periksa pesan
          </Button>
        </form>

        <div aria-live="polite" className="mt-6">
          {state.status === "error" && (
            <div className="border-warning/40 bg-warning/10 flex items-start gap-3 rounded-xl border p-4 text-sm">
              <AlertTriangle className="text-warning mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {state.message}
            </div>
          )}
          {state.status === "done" && <ResultCard result={state.result} />}
        </div>
      </Card>
    </section>
  );
}

function ResultCard({ result }: { result: DetectResponse }) {
  const percent = Math.round(result.score * 100);
  return (
    <div
      className={cn(
        "space-y-4 rounded-xl border p-4",
        result.isSpam ? "border-destructive/40 bg-destructive/5" : "border-success/40 bg-success/5",
      )}
    >
      <div className="flex items-center gap-3">
        {result.isSpam ? (
          <ShieldAlert className="text-destructive size-6" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="text-success size-6" aria-hidden="true" />
        )}
        <div>
          <p className="font-semibold">{result.isSpam ? "Terdeteksi judol — pesan akan dihapus" : "Aman — pesan dibiarkan"}</p>
          <p className="text-muted-foreground text-xs">Skor risiko {percent}%</p>
        </div>
      </div>

      <div className="bg-muted h-2 overflow-hidden rounded-full" role="presentation">
        <div
          className={cn("h-full rounded-full transition-all", result.isSpam ? "bg-destructive" : "bg-success")}
          style={{ width: `${percent}%` }}
        />
      </div>

      <dl className="space-y-4 text-sm">
        <div>
          <dt className="text-muted-foreground text-xs">Setelah dinormalisasi</dt>
          <dd className="mt-1 font-mono text-xs break-words">{result.normalized || "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Sinyal yang ditemukan (ambang spam {Math.round(result.threshold * 100)}%)</dt>
          <dd className="mt-2">
            {result.signals.length === 0 ? (
              <span className="text-muted-foreground text-xs">Tidak ada pola yang cocok.</span>
            ) : (
              <ul className="space-y-1.5">
                {result.signals.map((signal) => (
                  <li key={`${signal.layer}-${signal.rule}`} className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{LAYER_LABEL[signal.layer] ?? signal.layer}</Badge>
                    <span className="min-w-0 font-mono text-xs break-words">{signal.rule}</span>
                    <span className="text-muted-foreground ml-auto text-xs tabular-nums">{Math.round(signal.strength * 100)}%</span>
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </div>
      </dl>
    </div>
  );
}
