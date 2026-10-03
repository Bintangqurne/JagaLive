-- AlterTable
ALTER TABLE "LiveSession" ADD COLUMN     "lastTickAt" TIMESTAMP(3),
ADD COLUMN     "processedUntil" INTEGER NOT NULL DEFAULT 0;
