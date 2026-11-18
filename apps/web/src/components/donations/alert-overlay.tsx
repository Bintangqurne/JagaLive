"use client";

import { formatRupiah } from "@jagalive/shared";
import * as React from "react";

import { DEFAULT_ALERT_STYLE, hiddenTransform } from "@/lib/donations/alert-style";
import type { OverlayAlert } from "@/lib/donations/overlay-types";
import { playPresetSound, playUrl } from "@/lib/donations/alert-sounds";
import { donationSpeech } from "@/lib/donations/terbilang";

declare global {
  interface Window {
    /** Disuntikkan OBS Studio ke browser source; OBS mengizinkan suara tanpa klik. */
    obsstudio?: unknown;
  }
}

const noopSubscribe = () => () => {};

/** Gelapkan warna hex (0–1) untuk ujung gradien kartu; tanpa color-mix supaya jalan di browser OBS lama. */
function shade(hex: string, amount: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const channel = (shift: number) => Math.round(((n >> shift) & 0xff) * (1 - amount));
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
}

const ALIGN = { top: "items-start", center: "items-center", bottom: "items-end" } as const;
const ORIGIN = { top: "top center", center: "center", bottom: "bottom center" } as const;

/** Nama suara yang cenderung perempuan (Google Bahasa Indonesia di Chrome, suara Windows/Edge perempuan). */
const FEMALE_HINT = /google|gadis|female|wanita|perempuan|zira|aria|jenny/i;

/** Suara Bahasa Indonesia bila terpasang (utamakan suara perempuan/Google); null = suara bawaan browser/sistem. */
function pickVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  const indonesian = voices.filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith("id"));
  return indonesian.find((v) => FEMALE_HINT.test(v.name)) ?? indonesian[0] ?? null;
}

/**
 * Tampilan alert donasi untuk browser source OBS. Berlangganan SSE, memutar alert satu per satu, dan membacakan pesan
 * (Web Speech API, bahasa Indonesia) bila diizinkan. Latar transparan.
 *
 * Suara: Chrome/Brave memblokir speechSynthesis sampai halaman pernah diklik/diketik. Di browser biasa (bukan OBS)
 * overlay menampilkan tombol untuk mengaktifkan suara, dan hasil TTS terakhir ditampilkan supaya tidak gagal diam-diam.
 */
export function AlertOverlay({ token, preview = false }: { token: string; preview?: boolean }) {
  const [current, setCurrent] = React.useState<OverlayAlert | null>(null);
  const [visible, setVisible] = React.useState(false);
  /** Status sambungan ke server; hanya ditampilkan pada mode pratinjau (di dashboard). */
  const [connected, setConnected] = React.useState(false);
  /** Catatan hasil TTS terakhir (hanya tampil di browser biasa/pratinjau, tidak di OBS). */
  const [ttsNote, setTtsNote] = React.useState<string | null>(null);
  // Keadaan browser dibaca lewat useSyncExternalStore: di server dianggap OBS/sudah aktif (tanpa tombol), sehingga
  // tidak ada beda hasil render server dan klien.
  const isObs = React.useSyncExternalStore(noopSubscribe, () => typeof window.obsstudio !== "undefined", () => true);
  const initiallyActive = React.useSyncExternalStore(
    noopSubscribe,
    () => (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ?? true,
    () => true,
  );
  const [clicked, setClicked] = React.useState(false);
  /** Browser menolak bicara ("not-allowed") meski dikira sudah aktif. */
  const [blocked, setBlocked] = React.useState(false);
  const needsClick = !isObs && !clicked && (blocked || !initiallyActive);
  const queue = React.useRef<OverlayAlert[]>([]);
  const seen = React.useRef(new Set<string>());
  const busy = React.useRef(false);
  /** Audio suara Indonesia dari server, dipesan sejak alert masuk antrean (object URL, atau null bila tidak tersedia). */
  const audioFor = React.useRef(new Map<string, Promise<{ url: string; provider: string } | null>>());

  /** Putar audio; true bila selesai diputar, false bila gagal (lalu dipakai suara browser). */
  const playAudio = React.useCallback((url: string, provider: string, volume: number): Promise<boolean> => {
    return new Promise((resolve) => {
      const audio = new Audio(url);
      audio.volume = Math.min(1, Math.max(0, volume / 100));
      let settled = false;
      const done = (ok: boolean) => {
        if (!settled) {
          settled = true;
          resolve(ok);
        }
      };
      audio.onended = () => done(true);
      audio.onerror = () => done(false);
      audio
        .play()
        .then(() => setTtsNote(provider === "google" ? "Suara: Google (Bahasa Indonesia)" : "Suara: Bahasa Indonesia (server JagaLive)"))
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "NotAllowedError") {
            setBlocked(true);
            setClicked(false);
            setTtsNote("Suara diblokir browser: klik halaman ini sekali.");
          }
          done(false);
        });
      setTimeout(() => done(true), 60_000);
    });
  }, []);

  const speak = React.useCallback((text: string, volume = 100): Promise<void> => {
    return new Promise((resolve) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setTtsNote("Browser ini tidak mendukung text-to-speech.");
        return resolve();
      }
      const synth = window.speechSynthesis;
      // Chrome kadang "macet" setelah lama diam; bersihkan antrean lama sebelum bicara.
      synth.cancel();
      synth.resume();
      const utterance = new SpeechSynthesisUtterance(text);
      const voice = pickVoice();
      if (voice) utterance.voice = voice;
      utterance.lang = voice?.lang ?? "id-ID";
      utterance.rate = 1;
      utterance.volume = Math.min(1, Math.max(0, volume / 100));
      let settled = false;
      const done = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };
      utterance.onstart = () => setTtsNote(`Suara: dibacakan (${voice ? voice.name : "suara bawaan; suara Bahasa Indonesia tidak terpasang"})`);
      utterance.onend = done;
      utterance.onerror = (event) => {
        if (event.error === "not-allowed") {
          setBlocked(true);
          setClicked(false);
          setTtsNote("Suara diblokir browser: klik halaman ini sekali.");
        } else if (event.error !== "interrupted" && event.error !== "canceled") {
          setTtsNote(`Suara gagal: ${event.error}`);
        }
        done();
      };
      synth.speak(utterance);
      // Jaga-jaga bila onend tidak pernah terpanggil.
      setTimeout(done, 30_000);
    });
  }, []);

  // Daftar suara dimuat asinkron di Chrome; memicu pemuatan lebih awal.
  React.useEffect(() => {
    window.speechSynthesis?.getVoices();
    const onVoices = () => window.speechSynthesis?.getVoices();
    window.speechSynthesis?.addEventListener?.("voiceschanged", onVoices);
    return () => window.speechSynthesis?.removeEventListener?.("voiceschanged", onVoices);
  }, []);

  function enableSound() {
    setClicked(true);
    setBlocked(false);
    // Bunyi "ting" singkat sebagai konfirmasi (netral bahasa); klik ini sekaligus membuka izin suara browser.
    try {
      const context = new AudioContext();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = 880;
      gain.gain.setValueAtTime(0.15, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.4);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.4);
      oscillator.onended = () => void context.close();
    } catch {
      // tanpa Web Audio: tidak apa-apa
    }
    setTtsNote("Suara aktif.");
  }

  React.useEffect(() => {
    let cancelled = false;
    const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

    async function drain() {
      if (busy.current) return;
      busy.current = true;
      while (!cancelled && queue.current.length > 0) {
        const alert = queue.current.shift()!;
        setCurrent(alert);
        setVisible(true);
        // Urutan: efek suara pilihan kreator, lalu pembaca. Pembaca utama: audio Bahasa Indonesia dari server;
        // cadangan: suara browser. Nominal diucapkan dengan kata ("dua puluh lima ribu rupiah").
        const spoken = (async () => {
          if (alert.sound === "custom") {
            const result = await playUrl(`/api/overlay/${encodeURIComponent(token)}/sound?v=${alert.soundVersion}`, alert.soundVolume);
            if (result === "blocked") {
              setBlocked(true);
              setClicked(false);
              setTtsNote("Suara diblokir browser: klik halaman ini sekali.");
            }
          } else {
            await playPresetSound(alert.sound, alert.soundVolume);
          }
          if (!alert.speak || !alert.message) return;
          const got = await (audioFor.current.get(alert.key) ?? Promise.resolve(null));
          audioFor.current.delete(alert.key);
          const played = got ? await playAudio(got.url, got.provider, alert.ttsVolume) : false;
          if (got) URL.revokeObjectURL(got.url);
          if (!played) await speak(donationSpeech(alert.name, alert.amount, alert.message), alert.ttsVolume);
        })();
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
      if (alert.speak && alert.message) {
        // Pesan audio sekarang (sintesis butuh 1–3 detik) agar siap saat alert tampil.
        audioFor.current.set(
          alert.key,
          fetch(`/api/overlay/${encodeURIComponent(token)}/tts/${encodeURIComponent(alert.id)}`)
            .then(async (response) =>
              response.ok ? { url: URL.createObjectURL(await response.blob()), provider: response.headers.get("X-JagaLive-Voice") ?? "local" } : null,
            )
            .catch(() => null),
        );
      }
      // Muat gambar lebih dulu supaya langsung tampil saat alert muncul.
      if (alert.imageUrl) new Image().src = alert.imageUrl;
      queue.current.push(alert);
      void drain();
    });
    source.addEventListener("gone", () => source.close());
    return () => {
      cancelled = true;
      source.close();
      window.speechSynthesis?.cancel();
    };
  }, [token, speak, playAudio]);

  const showHelp = !isObs;
  // Alert dari server versi lama (tanpa gaya) tetap tampil dengan gaya bawaan.
  const style = current?.style ?? DEFAULT_ALERT_STYLE;
  const scale = style.scale / 100;
  const shown = `scale(${scale})`;
  const hidden = style.animation === "pop" ? `scale(${0.6 * scale})` : `${hiddenTransform(style.animation, style.position)} scale(${scale})`;

  return (
    <div className={`pointer-events-none flex min-h-screen justify-center p-8 ${ALIGN[style.position]}`} data-testid="overlay-root" data-position={style.position}>
      {preview ? (
        <span
          className="absolute top-2 left-2 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white"
          data-testid="overlay-status"
          data-connected={connected ? "true" : "false"}
        >
          {connected ? "● Terhubung" : "○ Menyambung…"}
        </span>
      ) : null}

      {showHelp && needsClick ? (
        <button
          type="button"
          onClick={enableSound}
          className="pointer-events-auto absolute top-2 left-1/2 -translate-x-1/2 rounded-full bg-[#FD6118] px-4 py-2 text-sm font-semibold text-white shadow-lg"
          data-testid="enable-sound"
        >
          🔊 Klik sekali untuk mengaktifkan suara
        </button>
      ) : null}

      {showHelp && ttsNote ? (
        <span className="absolute top-2 right-2 max-w-[60%] rounded-full bg-black/60 px-2.5 py-1 text-right text-xs text-white" data-testid="tts-note">
          {ttsNote}
        </span>
      ) : null}

      {current ? (
        <div
          key={current.key}
          data-testid="overlay-alert"
          data-hidden={current.hidden ? "true" : "false"}
          data-animation={style.animation}
          className="w-full max-w-xl overflow-hidden rounded-2xl text-white shadow-2xl transition-all duration-500"
          style={{
            opacity: visible ? 1 : 0,
            transform: visible ? shown : hidden,
            transformOrigin: ORIGIN[style.position],
            background: `linear-gradient(135deg, ${style.color} 0%, ${shade(style.color, 0.25)} 70%, ${shade(style.color, 0.45)} 100%)`,
          }}
        >
          {current.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- gambar unggahan kreator (GIF animasi), bukan aset statis
            <img src={current.imageUrl} alt="" className="mx-auto mt-4 max-h-48 w-auto max-w-[85%] object-contain" data-testid="overlay-image" />
          ) : null}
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
