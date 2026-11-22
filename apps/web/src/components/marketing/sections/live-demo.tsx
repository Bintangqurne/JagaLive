"use client";

import { AlertTriangle, CheckCircle2, Loader2, ShieldAlert } from "lucide-react";
import { useState } from "react";

import { GlitchText, HudPanel, SectionTag } from "@/components/marketing/cyber";
import { Badge } from "@/components/marketing/ui/badge";
import { Button } from "@/components/marketing/ui/button";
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
        <SectionTag label="Demo langsung" className="lg:justify-center" />
        <h2 className="text-4xxl leading-tight font-semibold tracking-tight text-balance md:text-5xl lg:text-6xl">
          Coba sendiri: <span className="text-gradient">judol atau bukan?</span>
        </h2>
        <p className="text-muted-foreground leading-snug md:text-lg lg:text-xl">
          Ketik pesan, samarkan sekreatif mungkin. Ini engine yang sama dengan yang bekerja saat kamu live.
        </p>
      </div>

      <HudPanel className="mx-auto max-w-3xl" innerClassName="overflow-hidden">
        {/* Bilah judul terminal */}
        <div className="text-muted-foreground flex items-center justify-between border-b px-5 py-3 font-mono text-[0.7rem] tracking-widest uppercase">
          <span>Engine deteksi JagaLive</span>
          <span className="flex items-center gap-1.5 text-emerald-500">
            <span className="size-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_var(--color-emerald-500)]" /> Siap
          </span>
        </div>

        <div className="p-5 sm:p-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void check(message);
            }}
            className="space-y-4"
          >
            <label htmlFor="demo-message" className="text-muted-foreground font-mono text-xs tracking-widest uppercase">
              &gt; Pesan live chat
            </label>
            <textarea
              id="demo-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={500}
              rows={3}
              className="clip-corner-sm border-primary/30 placeholder:text-muted-foreground focus-visible:border-primary w-full resize-none border bg-black/30 px-3 py-2 font-mono text-base outline-none focus-visible:shadow-[inset_0_0_14px_color-mix(in_oklab,var(--primary)_30%,transparent)]"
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
                  className="clip-corner-sm hover:border-primary/60 hover:text-primary text-muted-foreground max-w-full truncate border px-3 py-1 font-mono text-xs transition-colors"
                >
                  {example}
                </button>
              ))}
            </div>

            <Button
              type="submit"
              className="clip-corner font-mono tracking-wider uppercase"
              disabled={state.status === "loading" || !message.trim()}
            >
              {state.status === "loading" && <Loader2 className="animate-spin" />}
              Periksa pesan
            </Button>
          </form>

          <div aria-live="polite" className="mt-6">
            {state.status === "error" && (
              <div className="clip-corner-sm border-warning/40 bg-warning/10 flex items-start gap-3 border p-4 text-sm">
                <AlertTriangle className="text-warning mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {state.message}
              </div>
            )}
            {state.status === "done" && <ResultCard result={state.result} />}
          </div>
        </div>
      </HudPanel>
    </section>
  );
}

const SEGMENTS = 20;

function ResultCard({ result }: { result: DetectResponse }) {
  const percent = Math.round(result.score * 100);
  const lit = Math.round((percent / 100) * SEGMENTS);
  return (
    <div
      className={cn(
        "clip-corner space-y-4 border p-4",
        result.isSpam ? "border-destructive/50 bg-destructive/5" : "border-success/50 bg-success/5",
      )}
    >
      <div className="flex items-center gap-3">
        {result.isSpam ? (
          <ShieldAlert className="text-destructive size-7" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="text-success size-7" aria-hidden="true" />
        )}
        <div className="min-w-0">
          <p className={cn("font-mono text-xl font-semibold tracking-widest", result.isSpam ? "text-destructive" : "text-success")}>
            {result.isSpam ? <GlitchText text="BLOCKED" /> : "AMAN"}
          </p>
          <p className="text-muted-foreground text-xs">
            {result.isSpam ? "Terdeteksi judol — pesan akan dihapus" : "Pesan dibiarkan"} · skor risiko {percent}%
          </p>
        </div>
      </div>

      {/* Meter skor bersegmen */}
      <div className="flex gap-1" role="presentation">
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <span
            key={i}
            className={cn(
              "h-2.5 flex-1 transition-colors",
              i < lit ? (result.isSpam ? "bg-destructive shadow-[0_0_6px_var(--destructive)]" : "bg-success") : "bg-muted",
            )}
          />
        ))}
      </div>

      <dl className="space-y-4 text-sm">
        <div>
          <dt className="text-muted-foreground font-mono text-[0.7rem] tracking-widest uppercase">Setelah dinormalisasi</dt>
          <dd className="mt-1 font-mono text-xs break-words">{result.normalized || "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground font-mono text-[0.7rem] tracking-widest uppercase">
            Sinyal (ambang spam {Math.round(result.threshold * 100)}%)
          </dt>
          <dd className="mt-2">
            {result.signals.length === 0 ? (
              <span className="text-muted-foreground text-xs">Tidak ada pola yang cocok.</span>
            ) : (
              <ul className="space-y-1.5">
                {result.signals.map((signal) => (
                  <li key={`${signal.layer}-${signal.rule}`} className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary" className="clip-corner-sm rounded-none font-mono">
                      {LAYER_LABEL[signal.layer] ?? signal.layer}
                    </Badge>
                    <span className="min-w-0 font-mono text-xs break-words">{signal.rule}</span>
                    <span className="text-muted-foreground ml-auto font-mono text-xs tabular-nums">{Math.round(signal.strength * 100)}%</span>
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
