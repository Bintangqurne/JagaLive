-- CreateEnum
CREATE TYPE "WorkerState" AS ENUM ('WAITING', 'MONITORING', 'PAUSED', 'ERROR');

-- AlterTable
ALTER TABLE "LiveSession" ADD COLUMN     "endReason" TEXT;

-- AlterTable
ALTER TABLE "ModerationLog" ADD COLUMN     "externalBanId" TEXT,
ADD COLUMN     "unbanError" TEXT,
ADD COLUMN     "unbanStatus" "ActionStatus";

-- CreateTable
CREATE TABLE "LiveChatMessage" (
    "id" SERIAL NOT NULL,
    "sessionId" TEXT NOT NULL,
    "youtubeMessageId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "isPrivileged" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkerHeartbeat" (
    "channelId" TEXT NOT NULL,
    "state" "WorkerState" NOT NULL,
    "detail" TEXT,
    "liveChatId" TEXT,
    "videoId" TEXT,
    "title" TEXT,
    "sessionId" TEXT,
    "quotaUsed" INTEGER NOT NULL DEFAULT 0,
    "quotaBudget" INTEGER NOT NULL DEFAULT 10000,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkerHeartbeat_pkey" PRIMARY KEY ("channelId")
);

-- CreateIndex
CREATE INDEX "LiveChatMessage_sessionId_id_idx" ON "LiveChatMessage"("sessionId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "LiveChatMessage_sessionId_youtubeMessageId_key" ON "LiveChatMessage"("sessionId", "youtubeMessageId");

-- AddForeignKey
ALTER TABLE "LiveChatMessage" ADD CONSTRAINT "LiveChatMessage_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "LiveSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkerHeartbeat" ADD CONSTRAINT "WorkerHeartbeat_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "Channel"("id") ON DELETE CASCADE ON UPDATE CASCADE;
