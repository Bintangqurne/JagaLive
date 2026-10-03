/** ID pesan simulasi: `sim:<seed>:<indeks>`. Kunci idempotensi di ModerationLog. */
export function simMessageId(seed: number, index: number): string {
  return `sim:${seed}:${index}`;
}

export function parseSimMessageId(id: string): { seed: number; index: number } | null {
  const match = /^sim:(\d+):(\d+)$/.exec(id);
  if (!match) return null;
  return { seed: Number(match[1]), index: Number(match[2]) };
}
