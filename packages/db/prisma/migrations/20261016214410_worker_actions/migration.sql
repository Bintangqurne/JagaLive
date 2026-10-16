-- CreateEnum
CREATE TYPE "ActionStatus" AS ENUM ('SIMULATED', 'PENDING', 'APPLIED', 'FAILED', 'SKIPPED');

-- AlterTable
ALTER TABLE "LiveSession" ADD COLUMN     "pageToken" TEXT;

-- AlterTable
ALTER TABLE "ModerationLog" ADD COLUMN     "actionError" TEXT,
ADD COLUMN     "actionStatus" "ActionStatus" NOT NULL DEFAULT 'SIMULATED';
