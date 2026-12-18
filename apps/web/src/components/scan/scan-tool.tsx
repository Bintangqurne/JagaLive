"use client";

import { AlertTriangle, CheckCircle2, ExternalLink, Link2, Loader2, ScanSearch, ShieldCheck, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { ModerateResponse } from "@/app/api/scan/moderate/route";
import type { ScanResponse } from "@/app/api/scan/route";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import type { CoordinationLevel } from "@/lib/scan/analyze-comments";
import { parseYouTubeVideoId } from "@/lib/scan/youtube-url";
import { cn } from "@/lib/utils";

const LEVEL: Record<CoordinationLevel, { label: string; cls: string }> = {
  rendah: { label: "Rendah", cls: "text-emerald-600 dark:text-emerald-400" },
  sedang: { label: "Sedang", cls: "text-amber-700 dark:text-amber-400" },
  tinggi: { label: "Tinggi", cls: "text-destructive" },
};

const pct = (x: number) => `${(Math.round(x * 1000) / 10).toLocaleString("id-ID")}%`;
const time = (iso: string) => new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function channelUrl(id?: string) {
  return id && id.startsWith("UC") && !id.includes("_") ? `https://www.youtube.com/channel/${id}` : undefined;
}

function Author({ name, id }: { name: string; id?: string }) {
  const href = channelUrl(id);
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="hover:text-primary font-medium underline-offset-2 hover:underline">
      {name}
    </a>
  ) : (
    <span className="font-medium">{name}</span>
  );
}

function Stat({ label, value, hint, className }: { label: string; value: string; hint?: string; className?: string }) {
  return (
    <Card className="gap-1 py-4">
      <CardContent className="px-4">
        <p className="text-muted-foreground text-sm">{label}</p>
        <p className={cn("mt-1 text-3xl font-bold tabular-nums", className)}>{value}</p>
        {hint ? <p className="text-muted-foreground mt-1 text-xs">{hint}</p> : null}
      </CardContent>
    </Card>
  );
}

/** Kotak pilih satu/beberapa komentar (hanya untuk pemilik video), atau label "Dihapus" bila sudah dihapus. */
function Pick({
  ids,
  label,
  enabled,
  selected,
  removed,
  onToggle,
}: {
  ids: readonly string[];
  label: string;
  enabled: boolean;
  selected: ReadonlySet<string>;
  removed: ReadonlySet<string>;
  onToggle: (ids: readonly string[], on: boolean) => void;
}) {
  if (!enabled) return null;
  const left = ids.filter((id) => !removed.has(id));
  if (left.length === 0) {
    return (
      <Badge variant="outline" className="shrink-0 border-emerald-600/40 text-emerald-700 dark:text-emerald-400">
        Dihapus
      </Badge>
    );
  }
  const all = left.every((id) => selected.has(id));
  const some = left.some((id) => selected.has(id));
  return (
    <Checkbox
      aria-label={label}
      className="mt-0.5 shrink-0"
      checked={all ? true : some ? "indeterminate" : false}
      onCheckedChange={(v) => onToggle(left, v === true)}
    />
  );
}

/** Formulir + hasil pemindaian komentar video YouTube (khusus pengguna yang login). Link bisa dibagikan lewat ?v=. */
/** `canReport`: tampilkan tautan ke halaman Pengaduan kreator (tidak untuk panel admin). */
export function ScanTool({ canReport = false }: { canReport?: boolean } = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [url, setUrl] = useState(params.get("v") ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResponse | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  // Hapus komentar (pemilik video, atau simulasi pada data contoh).
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [banAuthor, setBanAuthor] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Jumlah saat dialog dibuka, supaya judul dialog tidak berubah jadi "0" selama animasi menutup.
  const [confirmCount, setConfirmCount] = useState(0);
  const openConfirm = () => {
    setConfirmCount(selected.size);
    setConfirmOpen(true);
  };
  const [deleting, setDeleting] = useState(false);
  const [modMessage, setModMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const run = useCallback(
    async (value: string) => {
      const target = value.trim();
      if (!target) return;
      if (target.toLowerCase() !== "contoh" && !parseYouTubeVideoId(target)) {
        setResult(null);
        setError("Link tidak dikenali. Contoh: https://www.youtube.com/watch?v=… atau youtu.be/…");
        return;
      }
      setPending(true);
      setError(null);
      try {
        const res = await fetch("/api/scan", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ url: target }),
        });
        const body = await res.json().catch(() => null);
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        if (!res.ok) {
          setResult(null);
          setError(body?.error ?? "Pemindaian gagal. Coba lagi.");
          return;
        }
        const data = body as ScanResponse;
        setResult(data);
        setSelected(new Set());
        setRemoved(new Set());
        setBanAuthor(false);
        setModMessage(null);
        router.replace(`${pathname}?v=${encodeURIComponent(data.sample ? "contoh" : data.video.id)}`, { scroll: false });
        requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
      } catch {
        setError("Tidak bisa terhubung ke server. Periksa koneksi internet.");
      } finally {
        setPending(false);
      }
    },
    [pathname, router],
  );

  // Link bersama (?v=…) langsung dipindai sekali saat halaman dibuka.
  useEffect(() => {
    const v = params.get("v");
    if (v && !started.current) {
      started.current = true;
      void run(v);
    }
  }, [params, run]);

  const r = result?.report;
  const canDelete = result?.moderation === "owner" || result?.moderation === "demo";
  const demo = result?.moderation === "demo";

  const judolIds = useMemo(() => r?.judol.commentIds ?? [], [r]);
  const flaggedIds = useMemo(() => {
    if (!r) return [];
    const ids = new Set(r.judol.commentIds);
    for (const k of r.coordination.clusters) for (const m of k.members) ids.add(m.id);
    for (const a of r.coordination.repeatAuthors) for (const id of a.commentIds) ids.add(id);
    return [...ids];
  }, [r]);

  const toggle = useCallback((ids: readonly string[], on: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }, []);
  const selectOnly = (ids: readonly string[]) => setSelected(new Set(ids.filter((id) => !removed.has(id))));
  const pickProps = { enabled: canDelete, selected, removed, onToggle: toggle };

  async function deleteSelected() {
    if (!result) return;
    const ids = [...selected];
    setDeleting(true);
    setModMessage(null);
    try {
      let rejected: string[] = [];
      let failed = 0;
      if (demo) {
        rejected = ids;
      } else {
        for (let i = 0; i < ids.length; i += 200) {
          const res = await fetch("/api/scan/moderate", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ videoId: result.video.id, commentIds: ids.slice(i, i + 200), banAuthor }),
          });
          const body = await res.json().catch(() => null);
          if (!res.ok) throw new Error(body?.error ?? "Gagal menghapus komentar.");
          const data = body as ModerateResponse;
          rejected = [...rejected, ...data.rejected];
          failed += data.failed.length;
        }
      }
      setRemoved((prev) => new Set([...prev, ...rejected]));
      setSelected(new Set());
      const what = `${rejected.length} komentar ${demo ? "ditandai terhapus (simulasi)" : "dihapus dari video"}`;
      setModMessage({
        ok: failed === 0,
        text:
          `${what}${banAuthor ? ", akun pengirimnya diblokir dari channel" : ""}.` +
          (failed ? ` ${failed} komentar gagal dihapus; mungkin sudah dihapus atau bukan di channel-mu.` : "") +
          (demo ? " Di video milikmu, komentar ini benar-benar disembunyikan dari YouTube." : ""),
      });
    } catch (e) {
      setModMessage({ ok: false, text: e instanceof Error ? e.message : "Gagal menghapus komentar." });
    } finally {
      setDeleting(false);
      setConfirmOpen(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardContent>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void run(url);
            }}
          >
            <label htmlFor="scan-url" className="text-sm font-medium">
              Link video YouTube
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Link2 className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
                <Input
                  id="scan-url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  inputMode="url"
                  autoComplete="off"
                  placeholder="https://www.youtube.com/watch?v=…"
                  className="h-10 pl-9"
                />
              </div>
              <Button type="submit" disabled={pending || !url.trim()} className="h-10">
                {pending ? <Loader2 className="animate-spin" /> : <ScanSearch />}
                {pending ? "Memindai…" : "Periksa"}
              </Button>
            </div>
            <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0"
                disabled={pending}
                onClick={() => {
                  setUrl("contoh");
                  void run("contoh");
                }}
              >
                Coba contoh
              </Button>
              <span>Memindai ±500 komentar terbaru. Komentar tidak disimpan. Video di channel-mu yang terhubung bisa langsung dibersihkan.</span>
            </div>
            {error ? (
              <p role="alert" className="text-destructive flex items-start gap-2 text-sm">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                {error}
              </p>
            ) : null}
          </form>
        </CardContent>
      </Card>

      {result && r ? (
        <div ref={resultRef} className="flex scroll-mt-20 flex-col gap-6" aria-live="polite">
          <div className="flex flex-wrap items-center gap-4">
            {result.video.thumbnail ? (
              // eslint-disable-next-line @next/next/no-img-element -- thumbnail dari i.ytimg.com
              <img src={result.video.thumbnail} alt="" className="h-20 w-36 shrink-0 rounded-md object-cover" />
            ) : null}
            <div className="min-w-[min(100%,14rem)] flex-1">
              <p className="text-lg leading-snug font-semibold">{result.video.title}</p>
              <p className="text-muted-foreground text-sm">
                {result.video.channelTitle} · dipindai {time(result.scannedAt)}
                {result.sample ? " · data tiruan" : ""}
              </p>
            </div>
            {!result.sample ? (
              <Button asChild variant="outline" size="sm">
                <a href={`https://www.youtube.com/watch?v=${result.video.id}`} target="_blank" rel="noopener noreferrer">
                  Buka video <ExternalLink />
                </a>
              </Button>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Stat label="Komentar dipindai" value={r.totalComments.toLocaleString("id-ID")} hint={`${r.uniqueAuthors.toLocaleString("id-ID")} akun`} />
            <Stat
              label="Terindikasi judol"
              value={pct(r.judol.share)}
              hint={`${r.judol.count} komentar`}
              className={r.judol.count > 0 ? "text-destructive" : "text-emerald-600 dark:text-emerald-400"}
            />
            <Stat
              label="Koordinasi / buzzer"
              value={LEVEL[r.coordination.level].label}
              hint={`${r.coordination.clusters.length} kelompok akun`}
              className={LEVEL[r.coordination.level].cls}
            />
          </div>

          {result.moderation === "owner-not-connected" ? (
            <Card className="border-amber-500/40">
              <CardContent className="flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                <p>
                  <span className="font-medium">Video ini milik channel-mu.</span>{" "}
                  <span className="text-muted-foreground">Hubungkan izin YouTube supaya komentar judol dan buzzer bisa langsung dihapus dari sini.</span>
                </p>
                <Button asChild variant="outline" size="sm">
                  <Link href="/dashboard/settings/channel">Hubungkan YouTube</Link>
                </Button>
              </CardContent>
            </Card>
          ) : null}

          {result.moderation === "owner" && flaggedIds.length === 0 ? (
            <Card className="border-emerald-600/40" data-testid="scan-moderation-clean">
              <CardContent className="flex items-start gap-2 text-sm">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <p>
                  <span className="font-medium">Video ini milik channel-mu.</span>{" "}
                  <span className="text-muted-foreground">Tidak ada komentar judol atau buzzer yang perlu dihapus di komentar yang dipindai.</span>
                </p>
              </CardContent>
            </Card>
          ) : null}

          {canDelete && flaggedIds.length > 0 ? (
            <Card className="border-primary/40" data-testid="scan-moderation">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Trash2 className="text-primary size-5" /> {demo ? "Bersihkan komentar (simulasi)" : "Video ini milik channel-mu"}
                </CardTitle>
                <CardDescription>
                  {demo
                    ? "Pada video di channel milikmu yang terhubung, komentar yang dipilih bisa langsung dihapus dari YouTube. Di data contoh ini penghapusan hanya disimulasikan."
                    : "Pilih komentar yang ingin dihapus dari video. Tidak ada yang dihapus sebelum kamu konfirmasi; komentar yang tidak dipilih tetap tampil."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" disabled={judolIds.length === 0} onClick={() => selectOnly(judolIds)}>
                    Pilih semua judol ({judolIds.filter((id) => !removed.has(id)).length})
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => selectOnly(flaggedIds)}>
                    Pilih semua terindikasi ({flaggedIds.filter((id) => !removed.has(id)).length})
                  </Button>
                  <Button type="button" variant="ghost" size="sm" disabled={selected.size === 0} onClick={() => setSelected(new Set())}>
                    Kosongkan
                  </Button>
                </div>
                <div className="flex items-start gap-2 text-sm">
                  <Checkbox id="scan-ban-author" checked={banAuthor} onCheckedChange={(v) => setBanAuthor(v === true)} className="mt-0.5" />
                  <label htmlFor="scan-ban-author" className="cursor-pointer">
                    Blokir juga akun pengirimnya dari channel-mu
                    <span className="text-muted-foreground block text-xs">Bisa dibuka lagi di YouTube Studio → Setelan → Komunitas.</span>
                  </label>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="button" variant="destructive" disabled={selected.size === 0 || deleting} onClick={openConfirm}>
                    {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
                    Hapus {selected.size} komentar
                  </Button>
                  {modMessage ? (
                    <p role="status" className={cn("flex items-start gap-1.5 text-sm", modMessage.ok ? "text-emerald-700 dark:text-emerald-400" : "text-destructive")}>
                      {modMessage.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0" />}
                      {modMessage.text}
                    </p>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ) : null}

          {r.totalComments === 0 ? <p className="text-muted-foreground">Video ini belum punya komentar publik.</p> : null}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="text-primary size-5" /> Spam judi online
              </CardTitle>
              <CardDescription>Dinilai dengan mesin deteksi yang sama dengan Live Monitor.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {r.judol.count === 0 ? (
                <p className="text-muted-foreground text-sm">
                  Tidak ada komentar judol di komentar yang dipindai. YouTube juga sudah menahan sebagian spam sebelum tampil.
                </p>
              ) : (
                <>
                  {r.judol.topReasons.length ? (
                    <div className="flex flex-wrap gap-2">
                      {r.judol.topReasons.map((t) => (
                        <Badge key={t.reason} variant="outline" className="border-destructive/40 text-destructive">
                          {t.reason} ×{t.count}
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                  <ul className="divide-y rounded-md border">
                    {r.judol.comments.map((c) => (
                      <li key={c.id} className="flex gap-3 p-3 text-sm">
                        <Pick ids={[c.id]} label={`Pilih komentar ${c.authorName}`} {...pickProps} />
                        <div className={cn("min-w-0 flex-1 space-y-1", removed.has(c.id) && "opacity-50")}>
                          <div className="flex flex-wrap items-center gap-x-2 text-xs">
                            <Author name={c.authorName} id={c.authorChannelId} />
                            <span className="text-muted-foreground">{time(c.publishedAt)}</span>
                            <span className="text-destructive ml-auto font-mono">skor {c.score.toFixed(2)}</span>
                          </div>
                          <p className={cn("break-words", removed.has(c.id) && "line-through")}>{c.text}</p>
                          <p className="text-muted-foreground text-xs">Alasan: {c.reasons.join(" · ")}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {r.judol.count > r.judol.comments.length ? (
                    <p className="text-muted-foreground text-xs">
                      Menampilkan {r.judol.comments.length} dari {r.judol.count} komentar judol (skor tertinggi).
                      {canDelete ? " “Pilih semua judol” ikut memilih yang tidak ditampilkan." : ""}
                    </p>
                  ) : null}
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="text-primary size-5" /> Komentar terkoordinasi (indikasi buzzer)
              </CardTitle>
              <CardDescription>{r.coordination.summary}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {r.coordination.clusters.map((k, i) => (
                <div key={i} className={cn("space-y-3 rounded-md border p-4", k.judol ? "border-destructive/40" : "border-amber-500/40")}>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Pick ids={k.members.map((m) => m.id)} label="Pilih semua komentar di kelompok ini" {...pickProps} />
                    <Badge variant="outline" className={k.judol ? "border-destructive/40 text-destructive" : "border-amber-500/40 text-amber-700 dark:text-amber-400"}>
                      {k.judol ? "kampanye judol" : k.site ? "menyebut situs yang sama" : "seragam"}
                    </Badge>
                    <span className="text-muted-foreground">
                      {k.authors} akun · {k.comments} komentar · rentang {k.spanMinutes.toLocaleString("id-ID")} menit
                    </span>
                  </div>
                  <blockquote className="border-primary/50 border-l-2 pl-3 text-sm break-words">“{k.sample}”</blockquote>
                  <ul className="text-muted-foreground list-inside list-disc text-sm">
                    {k.reasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                  <details className="text-sm">
                    <summary className="text-primary cursor-pointer select-none">Lihat {k.members.length} akun</summary>
                    <ul className="mt-2 space-y-1.5">
                      {k.members.map((m) => (
                        <li key={m.id} className={cn("flex items-start gap-2", removed.has(m.id) && "opacity-50")}>
                          <Pick ids={[m.id]} label={`Pilih komentar ${m.authorName}`} {...pickProps} />
                          <div className="flex min-w-0 flex-wrap gap-x-2">
                            <Author name={m.authorName} id={m.authorChannelId} />
                            <span className="text-muted-foreground text-xs">{time(m.publishedAt)}</span>
                            {m.accountFlags.map((f) => (
                              <span key={f} className="text-xs text-amber-700 dark:text-amber-400">
                                {f}
                              </span>
                            ))}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </details>
                </div>
              ))}
              {r.coordination.repeatAuthors.length ? (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Akun yang mengulang komentar yang sama</p>
                  <ul className="divide-y rounded-md border text-sm">
                    {r.coordination.repeatAuthors.map((a) => (
                      <li key={a.authorChannelId ?? a.authorName} className="flex gap-3 p-3">
                        <Pick ids={a.commentIds} label={`Pilih semua komentar ${a.authorName}`} {...pickProps} />
                        <p className={cn("min-w-0", a.commentIds.every((id) => removed.has(id)) && "opacity-50")}>
                          <Author name={a.authorName} id={a.authorChannelId} /> <span className="text-muted-foreground">· {a.comments}× </span>
                          <span className="break-words">“{a.sample}”</span>
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <p className="text-muted-foreground text-xs leading-relaxed">
                Ini indikasi, bukan vonis. Komentar seragam bisa juga datang dari penggemar yang menyalin pesan yang sama. Sinyalnya berasal
                dari riset text mining kami tentang perilaku buzzer: teks kembar dari banyak akun, muncul berdekatan, akun baru atau belum
                punya video, dan nama berakhiran deret angka.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Langkah berikutnya</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="text-muted-foreground list-inside list-disc space-y-1 text-sm">
                <li>Laporkan komentar judol lewat menu ⋮ → Laporkan → Spam atau penipuan di YouTube.</li>
                <li>
                  Situs judi bisa diadukan ke Komdigi di{" "}
                  <a href="https://aduankonten.id" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                    aduankonten.id
                  </a>
                  .
                </li>
                <li>Untuk live chat channel-mu sendiri, Live Monitor menghapus spam judol otomatis saat kamu live.</li>
                {canReport ? (
                  <li>
                    Hasil kurang tepat?{" "}
                    <Link
                      href={`/dashboard/complaints?kategori=WRONG_DETECTION&link=${encodeURIComponent(`https://www.youtube.com/watch?v=${result.video.id}`)}`}
                      className="text-primary hover:underline"
                    >
                      Laporkan lewat Pengaduan
                    </Link>
                    .
                  </li>
                ) : null}
              </ul>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Bilah aksi melayang saat ada komentar terpilih, supaya tombol hapus terjangkau tanpa menggulir ke atas. */}
      {canDelete && selected.size > 0 && !confirmOpen ? (
        <div className="bg-background/95 supports-[backdrop-filter]:bg-background/80 sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 shadow-lg backdrop-blur">
          <span className="text-sm font-medium">{selected.size} komentar dipilih</span>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              Batal
            </Button>
            <Button type="button" variant="destructive" size="sm" onClick={openConfirm}>
              <Trash2 /> Hapus
            </Button>
          </div>
        </div>
      ) : null}

      <AlertDialog open={confirmOpen} onOpenChange={(open) => !deleting && setConfirmOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus {confirmCount} komentar?</AlertDialogTitle>
            <AlertDialogDescription>
              {demo
                ? "Ini data contoh: tidak ada komentar sungguhan yang dihapus. Di video milikmu, komentar yang dipilih akan disembunyikan dari YouTube."
                : "Komentar yang dipilih akan disembunyikan dari video ini di YouTube (status ditolak) dan tidak tampil lagi untuk penonton."}
              {banAuthor ? " Akun pengirimnya juga diblokir dari channel-mu." : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              className="bg-destructive hover:bg-destructive/90 text-white"
              onClick={(e) => {
                e.preventDefault();
                void deleteSelected();
              }}
            >
              {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
              {demo ? "Hapus (simulasi)" : "Hapus dari YouTube"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
