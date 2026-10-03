/**
 * Antarmuka sumber live chat. Saat ini hanya `MockProvider` (simulasi); implementasi YouTube sungguhan
 * (YouTube Data API `liveChatMessages.list`) dapat ditambahkan nanti tanpa mengubah mesin moderasi.
 */

export interface LiveChatMessage {
  /** ID unik pesan di dalam sesi (juga kunci idempotensi di ModerationLog). */
  id: string;
  /** Nomor urut pesan di sesi, mulai dari 0. */
  index: number;
  authorId: string;
  authorName: string;
  text: string;
  publishedAt: Date;
}

export interface PollResult {
  /** Pesan baru sejak `cursor`, berurutan. */
  messages: LiveChatMessage[];
  /** Kursor untuk poll berikutnya. */
  nextCursor: number;
  /** Jeda minimal sebelum poll berikutnya (menghormati pollingIntervalMillis YouTube). */
  pollingIntervalMs: number;
}

export interface LiveChatProvider {
  poll(cursor: number): Promise<PollResult>;
}
