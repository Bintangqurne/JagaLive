import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/client";

function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL belum diatur. Salin .env.example ke .env lalu isi URL database.");
  }
  // Ukuran pool per proses. Di Vercel tiap instance serverless punya pool sendiri, jadi dibuat kecil
  // agar total koneksi ke pooler Neon tetap aman; di mesin lokal cukup besar untuk beberapa tab live.
  const max = Number(process.env.DATABASE_POOL_MAX ?? (process.env.VERCEL ? 3 : 10));
  return new PrismaClient({ adapter: new PrismaPg({ connectionString, max }) });
}

// Saat development, hot reload memuat ulang modul ini; simpan di globalThis agar tidak membuat pool baru.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

let instance: PrismaClient | undefined;

function getClient(): PrismaClient {
  // WAJIB di-cache di semua mode: tanpa ini setiap akses properti membuat klien + pool koneksi baru.
  if (instance) return instance;
  instance = globalForPrisma.prisma ?? createClient();
  if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = instance;
  return instance;
}

/**
 * Klien dibuat saat pertama dipakai, bukan saat modul di-import, sehingga
 * `next build` dan halaman yang tidak menyentuh DB tetap jalan tanpa DATABASE_URL.
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = getClient();
    const value = Reflect.get(client, property, client) as unknown;
    return typeof value === "function" ? value.bind(client) : value;
  },
});
