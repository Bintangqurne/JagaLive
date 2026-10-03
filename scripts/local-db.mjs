// Postgres lokal tanpa Docker (paket embedded-postgres) untuk development dan demo.
//
//   Terminal 1:  npm run db:local            (biarkan tetap berjalan)
//   Terminal 2:  npm run db:deploy && npm run db:seed
//
// Isi .env dengan:
//   DATABASE_URL="postgresql://jagalive:jagalive@localhost:54329/jagalive"
//   DIRECT_URL="postgresql://jagalive:jagalive@localhost:54329/jagalive"
//
// Data disimpan di .local/pg-data (diabaikan git) dan bertahan antar sesi.
import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
import path from "node:path";

const port = Number(process.env.LOCAL_DB_PORT ?? 54329);
const databaseDir = path.resolve(import.meta.dirname, "..", ".local", "pg-data");
const url = `postgresql://jagalive:jagalive@localhost:${port}/jagalive`;

const pg = new EmbeddedPostgres({
  databaseDir,
  user: "jagalive",
  password: "jagalive",
  port,
  persistent: true,
  // UTF8 wajib: emoji dan huruf fancy ada di data seed (default Windows memakai WIN1252).
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  onLog: () => {},
  onError: (message) => console.error(String(message).trim()),
});

const firstRun = !existsSync(path.join(databaseDir, "PG_VERSION"));
if (firstRun) {
  console.log("Menyiapkan database lokal (pertama kali)...");
  await pg.initialise();
}
await pg.start();
if (firstRun) await pg.createDatabase("jagalive");

console.log(`\nPostgres lokal siap di port ${port}.`);
console.log(`DATABASE_URL = ${url}`);
console.log("Tekan Ctrl+C untuk menghentikan. Data tetap tersimpan di .local/pg-data.\n");

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  console.log("\nMenghentikan Postgres...");
  await pg.stop();
  process.exit(0);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {}, 1 << 30);
