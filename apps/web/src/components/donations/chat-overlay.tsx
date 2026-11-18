"use client";

import * as React from "react";

import type { CleanChat, CleanChatMessage } from "@/lib/donations/chat-feed";

const POLL_MS = 2000;
/** Pesan lebih tua dari ini disembunyikan supaya layar tidak penuh obrolan lama saat chat sepi. */
const HIDE_AFTER_MS = 3 * 60_000;

/** Warna nama penonton yang tetap sama untuk orang yang sama. */
const NAME_COLORS = ["#7DD3FC", "#FDBA74", "#86EFAC", "#F9A8D4", "#C4B5FD", "#FDE68A"];
function nameColor(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return NAME_COLORS[Math.abs(hash) % NAME_COLORS.length]!;
}

/** Live chat yang sudah disaring JagaLive untuk browser source OBS: spam judol tidak pernah tampil. */
export function ChatOverlay({ token, max = 10 }: { token: string; max?: number }) {
  const [chat, setChat] = React.useState<CleanChat | null>(null);
  const [now, setNow] = React.useState(() => Date.now());

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch(`/api/overlay/${encodeURIComponent(token)}/chat`, { cache: "no-store" });
        if (response.ok && !cancelled) setChat((await response.json()) as CleanChat);
      } catch {
        // jaringan putus sebentar: pertahankan tampilan terakhir
      }
      if (!cancelled) setNow(Date.now());
    }
    void load();
    const timer = setInterval(load, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [token]);

  const messages: CleanChatMessage[] = (chat?.messages ?? []).filter((m) => now - new Date(m.at).getTime() < HIDE_AFTER_MS).slice(-max);

  return (
    <div className="flex min-h-screen flex-col justify-end gap-1.5 p-4" data-testid="chat-root" data-live={chat?.live ? "true" : "false"}>
      <style>{`@keyframes jagalive-chat-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }`}</style>
      {messages.map((m) => (
        <div
          key={m.id}
          className="w-fit max-w-full rounded-xl bg-black/55 px-3 py-1.5 text-base leading-snug text-white shadow-md break-words"
          style={{ animation: "jagalive-chat-in 300ms ease-out" }}
          data-testid="chat-message"
          data-id={m.id}
        >
          <span className="mr-1.5 font-semibold" style={{ color: m.role === "owner" ? "#FDE047" : m.role === "moderator" ? "#60A5FA" : nameColor(m.name) }}>
            {m.role === "owner" ? "👑 " : m.role === "moderator" ? "🛡️ " : ""}
            {m.name}
          </span>
          <span>{m.text}</span>
        </div>
      ))}
    </div>
  );
}
