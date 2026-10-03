import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const created = vi.hoisted(() => ({ clients: 0, pools: 0 }));

vi.mock("./generated/client", () => ({
  PrismaClient: class {
    user = { findMany: () => "ok" };
    constructor() {
      created.clients++;
    }
    $connect() {
      return "connected";
    }
  },
}));
vi.mock("@prisma/adapter-pg", () => ({
  PrismaPg: class {
    constructor() {
      created.pools++;
    }
  },
}));

const globalStore = globalThis as unknown as { prisma?: unknown };

beforeEach(() => {
  created.clients = 0;
  created.pools = 0;
  delete globalStore.prisma;
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("klien Prisma (lazy)", () => {
  it("meng-import modul tidak melempar walau DATABASE_URL kosong, baru melempar saat dipakai", async () => {
    vi.stubEnv("DATABASE_URL", "");
    const { prisma } = await import("./client");
    expect(() => prisma.user).toThrow(/DATABASE_URL/);
  });

  for (const mode of ["production", "development"]) {
    it(`hanya membuat SATU klien/pool walau diakses berkali-kali (NODE_ENV=${mode})`, async () => {
      vi.stubEnv("DATABASE_URL", "postgresql://u:p@localhost:5432/db");
      vi.stubEnv("NODE_ENV", mode);
      const { prisma } = await import("./client");

      for (let i = 0; i < 25; i++) {
        void prisma.user;
        void prisma.$connect();
      }
      expect(created.clients).toBe(1);
      expect(created.pools).toBe(1);
    });
  }

  it("method tetap terikat ke klien yang sama", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://u:p@localhost:5432/db");
    const { prisma } = await import("./client");
    expect(prisma.$connect()).toBe("connected");
  });
});
