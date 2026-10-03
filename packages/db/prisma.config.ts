import path from "node:path";
import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Skrip npm dijalankan dari packages/db, sedangkan .env berada di root repo.
config({ path: path.resolve(process.cwd(), "../../.env"), quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Migrasi memakai koneksi langsung (tanpa pooler). `generate` tidak butuh koneksi.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
