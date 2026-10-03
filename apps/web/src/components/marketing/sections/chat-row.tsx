import { Ban } from "lucide-react";

import type { MockMessage } from "@/components/marketing/sections/chat-data";
import { cn } from "@/lib/utils";

export function ChatRow({ message, removed }: { message: MockMessage; removed: boolean }) {
  return (
    <li
      className={cn(
        "flex items-start gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors duration-500",
        message.spam && removed && "bg-destructive/10",
      )}
    >
      <span className="bg-muted text-muted-foreground mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold uppercase">
        {message.author[0]}
      </span>
      <div className="min-w-0 flex-1">
        <span className="text-muted-foreground mr-2 text-xs font-medium">{message.author}</span>
        <span className={cn("break-words", message.spam && removed && "text-muted-foreground decoration-destructive line-through")}>
          {message.text}
        </span>
        {message.spam && removed && (
          <span className="text-destructive mt-0.5 flex items-center gap-1 text-[11px] font-medium">
            <Ban className="size-3" aria-hidden="true" /> Dihapus oleh JagaLive
          </span>
        )}
      </div>
    </li>
  );
}

/** Daftar pesan statis untuk perbandingan sebelum/sesudah. */
export function StaticChat({ messages, removeSpam }: { messages: MockMessage[]; removeSpam: boolean }) {
  const shown = removeSpam ? messages.filter((m) => !m.spam) : messages;
  return (
    <ul className="flex flex-col gap-0.5 p-2" aria-hidden="true">
      {shown.map((m, i) => (
        <ChatRow key={i} message={m} removed={false} />
      ))}
    </ul>
  );
}
