-- AlterEnum
ALTER TYPE "DetectionLayer" ADD VALUE 'FLOOD';

-- AlterTable
ALTER TABLE "LiveSession" ADD COLUMN     "emergencyUntil" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ModerationLog" ADD COLUMN     "fpReviewedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ModerationSettings" ADD COLUMN     "checkAuthorNames" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "emergencyMode" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "floodProtection" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN     "lapsedAt" TIMESTAMP(3),
ADD COLUMN     "lapsedFromPlan" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "notificationsSeenAt" TIMESTAMP(3);
