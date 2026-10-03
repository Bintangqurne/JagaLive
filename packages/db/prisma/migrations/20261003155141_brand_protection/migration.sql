-- AlterEnum
ALTER TYPE "DetectionLayer" ADD VALUE 'BRAND';

-- AlterEnum
ALTER TYPE "WordListType" ADD VALUE 'BRAND';

-- AlterTable
ALTER TABLE "LiveSession" ADD COLUMN     "brandTerms" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "ModerationSettings" ADD COLUMN     "brandBlockComparison" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "brandBlockDisparage" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "brandProtection" BOOLEAN NOT NULL DEFAULT false;
