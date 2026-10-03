import path from "node:path";
import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/client";
import { buildSeedData, DEMO_ACCOUNTS } from "./seed/build";

config({ path: path.resolve(process.cwd(), "../../.env"), quiet: true });

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL/DIRECT_URL belum diatur. Salin .env.example ke .env.");
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function main(): Promise<void> {
  const host = new URL(connectionString!).host;
  console.log(`Seeding ${host} …`);
  const data = buildSeedData();

  // Seed bersifat idempoten: kosongkan dulu (urutan mengikuti dependensi), lalu isi ulang.
  // Transaksi interaktif dengan batas waktu longgar: database cloud (mis. Neon) yang jauh atau baru bangun
  // dari mode tidur bisa melewati batas bawaan 2 detik untuk memulai transaksi.
  await prisma.$transaction(
    async (tx) => {
      await tx.moderationLog.deleteMany();
      await tx.liveSession.deleteMany();
      await tx.whitelistedUser.deleteMany();
      await tx.channelWordList.deleteMany();
      await tx.moderationSettings.deleteMany();
      await tx.channel.deleteMany();
      await tx.adminAuditLog.deleteMany();
      await tx.transaction.deleteMany();
      await tx.subscription.deleteMany();
      await tx.globalRule.deleteMany();
      await tx.spammerReputation.deleteMany();
      await tx.user.deleteMany();
      await tx.plan.deleteMany();
    },
    { maxWait: 30_000, timeout: 120_000 },
  );

  await prisma.plan.createMany({ data: data.plans });
  await prisma.user.createMany({ data: data.users });
  await prisma.globalRule.createMany({ data: data.globalRules });
  await prisma.channel.createMany({ data: data.channels });
  await prisma.moderationSettings.createMany({ data: data.settings });
  await prisma.channelWordList.createMany({ data: data.wordLists });
  await prisma.whitelistedUser.createMany({ data: data.whitelistedUsers });
  await prisma.subscription.createMany({ data: data.subscriptions });
  await prisma.transaction.createMany({ data: data.transactions });
  await prisma.liveSession.createMany({ data: data.sessions });
  await prisma.moderationLog.createMany({ data: data.logs });
  await prisma.spammerReputation.createMany({ data: data.reputations });
  await prisma.adminAuditLog.createMany({ data: data.auditLogs });

  console.log("Seed selesai:");
  for (const [table, rows] of Object.entries(data)) console.log(`  ${table.padEnd(18)} ${rows.length}`);
  console.log("\nAkun demo (login via /login saat DEMO_MODE=true):");
  console.log(`  Admin          ${DEMO_ACCOUNTS.admin.email}`);
  console.log(`  Kreator        ${DEMO_ACCOUNTS.creator.email}  (sudah onboarding, paket Pro)`);
  console.log(`  Kreator baru   ${DEMO_ACCOUNTS.newCreator.email}  (untuk mencoba wizard)`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
