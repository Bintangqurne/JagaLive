// Dijalankan sebelum `next build` (lihat apps/web/package.json). Hanya aktif di build production Vercel:
// menerapkan migrasi Prisma yang tertinggal ke database production, supaya skema database selalu sama dengan kode.
// Migrasi butuh koneksi langsung: pakai DIRECT_URL bila ada, kalau tidak turunkan dari DATABASE_URL (Neon: buang "-pooler").
// Alamat database tidak pernah dicetak. Bila migrasi gagal, build ikut gagal sehingga versi lama tetap tayang.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

if (process.env.VERCEL_ENV !== "production") {
  console.log("[migrate] dilewati (bukan build production Vercel)");
  process.exit(0);
}
const pooled = process.env.DATABASE_URL;
const direct = process.env.DIRECT_URL || pooled?.replace("-pooler.", ".");
if (!direct) {
  console.error("[migrate] DATABASE_URL tidak ada");
  process.exit(1);
}
const dbDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../packages/db");
const result = spawnSync("npx", ["prisma", "migrate", "deploy"], {
  cwd: dbDir,
  env: { ...process.env, DIRECT_URL: direct },
  stdio: "inherit",
  shell: process.platform === "win32",
});
process.exit(result.status ?? 1);
