'use client';

import { useEffect, useState } from 'react';

import { MOCK_MESSAGES } from '@/components/marketing/sections/chat-data';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';

const TOTAL = MOCK_MESSAGES.length;

/** Jumlah pesan spam di antara indeks 0 sampai (tidak termasuk) `upTo`, dengan skrip yang berulang. */
export function spamCountBefore(upTo: number): number {
  const spamPerCycle = MOCK_MESSAGES.filter((m) => m.spam).length;
  const full = Math.floor(upTo / TOTAL);
  const rest = MOCK_MESSAGES.slice(0, upTo % TOTAL).filter((m) => m.spam).length;
  return full * spamPerCycle + rest;
}

/**
 * Simulasi chat untuk mockup landing: pesan masuk tiap ~1,9 detik dan spam dihapus bot
 * ~0,9 detik kemudian. Skrip `MOCK_MESSAGES` berulang tanpa henti. Tanpa animasi
 * (prefers-reduced-motion) hasilnya adalah keadaan akhir yang statis.
 */
export function useChatSimulation(visibleCount: number) {
  const reduceMotion = usePrefersReducedMotion();
  const [count, setCount] = useState(visibleCount);
  const [removedUpTo, setRemovedUpTo] = useState(visibleCount - 1);

  useEffect(() => {
    if (reduceMotion) return;
    const id = window.setInterval(() => setCount((c) => c + 1), 1900);
    return () => window.clearInterval(id);
  }, [reduceMotion]);

  useEffect(() => {
    if (reduceMotion) return;
    const id = window.setTimeout(() => setRemovedUpTo(count), 900);
    return () => window.clearTimeout(id);
  }, [count, reduceMotion]);

  const shownCount = reduceMotion ? TOTAL : count;
  const shownRemoved = reduceMotion ? TOTAL : removedUpTo;
  const first = Math.max(0, shownCount - visibleCount);
  const indexes = Array.from({ length: shownCount - first }, (_, i) => first + i);

  return {
    /** Indeks pesan yang tampil (modulo panjang skrip untuk mengambil pesannya). */
    indexes,
    removedUpTo: shownRemoved,
    spamRemoved: spamCountBefore(shownRemoved),
    checked: shownCount * 14,
  };
}
