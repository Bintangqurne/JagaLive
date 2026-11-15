/*
  Warnings:

  - You are about to drop the column `isPrivileged` on the `LiveChatMessage` table. All the data in the column will be lost.

*/
-- AlterEnum
ALTER TYPE "WorkerState" ADD VALUE 'OFFLINE';

-- AlterTable
ALTER TABLE "LiveChatMessage" DROP COLUMN "isPrivileged",
ADD COLUMN     "authorRole" TEXT;
