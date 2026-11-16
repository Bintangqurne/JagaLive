"use client";

import { formatRupiah } from "@jagalive/shared";
import * as React from "react";

import type { OverlayAlert } from "@/lib/donations/overlay-types";

/**
 * Tampilan alert donasi untuk browser source OBS. Berlangganan SSE, memutar alert satu per satu, dan membacakan pesan
 * (Web Speech API, bahasa Indonesia) bila diizinkan. Latar transparan.
 */
export function AlertOverlay({ token, preview = false }: { token: string; preview?: boolean }) {
  const [current, setCurrent] = React.useState<OverlayAlert | null>(null);
  const [visible, setVisible] = React.useState(false);
  /** Status sambungan ke server; hanya ditampilkan pada mode pratinjau (di dashboard). */
  const [connected, setConnected] = React.useState(false);
  const queue = React.useRef<OverlayAlert[]>([]);
  const seen = React.useRef(new Set<string>());
  const busy = React.useRef(false);

  React.useEffect(() => {
    let cancelled = false;
    const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

    function speak(text: string): Promise<void> {
      return new Promise((resolve) => {
        if (typeof window === "undefined" || !("speechSynthesis" in window)) return resolve();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = "id-ID";
        const voice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("id"));
        if (voice) utterance.voice = voice;
        utterance.onend = () => resolve();
        utterance.onerror = () => resolve();
        window.speechSynthesis.speak(utterance);
        // Jaga-jaga bila onend tidak pernah terpanggil.
        setTimeout(resolve, 30_000);
      });
    }

    async function drain() {
      if (busy.current) return;
      busy.current = true;
      while (!cancelled && queue.current.length > 0) {
        const alert = queue.current.shift()!;
        setCurrent(alert);
        setVisible(true);
        const spoken = alert.speak && alert.message ? speak(`${alert.name} memberi ${formatRupiah(alert.amount)}. ${alert.message}`) : Promise.resolve();
        await Promise.all([wait(alert.durationSec * 1000), spoken]);
        setVisible(false);
        await wait(700);
      }
      busy.current = false;
    }

    // Posisi terakhir yang sudah diterima disimpan di browser. Bila tab dimuat ulang, "tidur", atau OBS menyegarkan
    // sumber browser, alert yang terlewat (maksimal 5 menit terakhir, dibatasi server) tetap diputar.
    const storageKey = `jagalive-overlay-cursor:${token}`;
    const remember = (event: Event) => {
      const id = Number((event as MessageEvent).lastEventId);
      if (!Number.isFinite(id) || id <= 0) return;
      try {
        localStorage.setItem(storageKey, String(id));
      } catch {
        // penyimpanan diblokir; overlay tetap jalan tanpa pemulihan
      }
    };
    let since = 0;
    try {
      since = Number(localStorage.getItem(storageKey)) || 0;
    } catch {
      since = 0;
    }
    const source = new EventSource(`/api/overlay/${encodeURIComponent(token)}/stream${since > 0 ? `?since=${since}` : ""}`);
    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);
    source.addEventListener("ready", remember);
    source.addEventListener("tick", remember);
    source.addEventListener("alert", (event) => {
      remember(event);
      const alert = JSON.parse((event as MessageEvent<string>).data) as OverlayAlert;
      if (seen.current.has(alert.key)) return;
      seen.current.add(alert.key);
      if (seen.current.size > 200) seen.current = new Set([...seen.current].slice(-100));
      queue.current.push(alert);
      void drain();
    });
    source.addEventListener("gone", () => source.close());
    return () => {
      cancelled = true;
      source.close();
      window.speechSynthesis?.cancel();
    };
  }, [token]);

  return (
    <div className="pointer-events-none flex min-h-screen items-end justify-center p-8" data-testid="overlay-root">
      {preview ? (
        <span
          className="absolute top-2 left-2 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white"
          data-testid="overlay-status"
          data-connected={connected ? "true" : "false"}
        >
          {connected ? "● Terhubung" : "○ Menyambung…"}
        </span>
      ) : null}
      {current ? (
        <div
          key={current.key}
          data-testid="overlay-alert"
          data-hidden={current.hidden ? "true" : "false"}
          className="w-full max-w-xl overflow-hidden rounded-2xl text-white shadow-2xl transition-all duration-500"
          style={{
            opacity: visible ? 1 : 0,
            transform: visible ? "translateY(0) scale(1)" : "translateY(24px) scale(0.96)",
            background: "linear-gradient(135deg, #0567FB 0%, #2F7BFF 60%, #FD6118 140%)",
          }}
        >
          <div className="px-6 pt-5 pb-2 text-center">
            <p className="text-lg font-semibold" data-testid="overlay-name">
              {current.name} <span className="font-normal opacity-90">memberi</span>
            </p>
            <p className="text-4xl font-extrabold tracking-tight" data-testid="overlay-amount">
              {formatRupiah(current.amount)}
            </p>
          </div>
          <div className="bg-black/25 px-6 py-4 text-center text-lg leading-snug break-words" data-testid="overlay-message">
            {current.message ? current.message : <span className="italic opacity-80">{current.hiddenText}</span>}
          </div>
        </div>
      ) : null}
    </div>
  );
}
