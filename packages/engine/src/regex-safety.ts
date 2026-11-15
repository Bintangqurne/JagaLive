import { performance } from "node:perf_hooks";
import vm from "node:vm";

import { MAX_MESSAGE_LENGTH } from "@jagalive/detection";

/**
 * Uji kecepatan regex aturan global pada pesan panjang yang sengaja menyulitkan (huruf/angka/spasi berulang
 * lalu satu karakter penggagal). Pemeriksaan statis di `validateRule` menolak pola eksponensial seperti (a+)+;
 * uji ini menangkap sisanya, misalnya `.*.*.*x` yang melambat secara polinomial pada pesan 1.000 karakter.
 *
 * Regex dijalankan di dalam `node:vm` dengan batas waktu, sehingga pola yang macet dihentikan paksa dan tidak
 * pernah membuat server menggantung. Hanya untuk sisi server (web dan worker).
 */

/** Batas waktu satu percobaan; lewat dari ini proses dihentikan paksa. */
const HARD_TIMEOUT_MS = 250;
/**
 * Satu pemeriksaan pesan terpanjang tidak boleh lebih lambat dari ini. Cukup longgar supaya server yang sedang sibuk
 * tidak membuat regex wajar (≈ 1 ms) ikut ditolak; pola berbahaya butuh ratusan milidetik sampai menit.
 */
const SLOW_MS = 60;

const FILLERS = ["a", "1", " ", "-", ".", "_", "x", "0", "a1", "a ", "1 ", "a-"];

const context = vm.createContext(Object.create(null) as object);
const probe = new vm.Script("new RegExp(pattern, 'i').test(input)");
const cache = new Map<string, string | null>();

/** Awalan huruf/angka biasa dari pola (mis. "pola" dari "pola\\s*(gacor|jitu)") supaya percobaan masuk lebih dalam. */
function literalPrefix(pattern: string): string {
  return /^[a-z0-9 ]*/i.exec(pattern)?.[0]?.toLowerCase() ?? "";
}

function inputs(pattern: string): string[] {
  const prefix = literalPrefix(pattern);
  const out: string[] = [];
  for (const filler of FILLERS) {
    for (const start of prefix ? ["", prefix] : [""]) {
      const body = filler.repeat(Math.ceil(MAX_MESSAGE_LENGTH / filler.length));
      out.push(`${start}${body}`.slice(0, MAX_MESSAGE_LENGTH - 1) + "!");
    }
  }
  return out;
}

/** Lama satu percobaan (ms), atau Infinity bila dihentikan karena melewati batas waktu. */
function timeOnce(pattern: string, input: string): number {
  Object.assign(context, { pattern, input });
  const started = performance.now();
  try {
    probe.runInContext(context, { timeout: HARD_TIMEOUT_MS });
  } catch {
    return Infinity;
  }
  return performance.now() - started;
}

/** Pesan penolakan bila regex terlalu lambat pada pesan panjang, atau null bila aman. Hasil di-cache per pola. */
export function regexPerformanceIssue(pattern: string): string | null {
  const cached = cache.get(pattern);
  if (cached !== undefined) return cached;

  let issue: string | null = null;
  try {
    new RegExp(pattern, "i");
    timeOnce(pattern, "pemanasan"); // kompilasi pertama tidak ikut dihitung
    for (const input of inputs(pattern)) {
      // Diulang sekali sebelum menolak, supaya jeda sesaat (GC, server sibuk) tidak dianggap regex lambat.
      if (timeOnce(pattern, input) > SLOW_MS && timeOnce(pattern, input) > SLOW_MS) {
        issue = "Regex terlalu lambat pada pesan panjang dan berisiko membuat sistem macet. Hindari pengulang yang bertumpuk seperti .*.* atau \\w+\\w+.";
        break;
      }
    }
  } catch (error) {
    issue = `Regex tidak valid: ${(error as Error).message}`;
  }
  cache.set(pattern, issue);
  return issue;
}
