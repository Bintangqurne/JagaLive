-- CreateEnum
CREATE TYPE "DonationStatus" AS ENUM ('PENDING', 'PAID', 'FAILED');

-- CreateTable
CREATE TABLE "DonationPage" (
    "userId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "bio" TEXT,
    "minAmount" INTEGER NOT NULL DEFAULT 5000,
    "overlayToken" TEXT NOT NULL,
    "ttsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "ttsMinAmount" INTEGER NOT NULL DEFAULT 10000,
    "alertMinAmount" INTEGER NOT NULL DEFAULT 0,
    "alertDurationSec" INTEGER NOT NULL DEFAULT 8,
    "goalTitle" TEXT,
    "goalAmount" INTEGER,
    "goalStartedAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DonationPage_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "Donation" (
    "id" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "donorName" TEXT NOT NULL,
    "donorEmail" TEXT,
    "amount" INTEGER NOT NULL,
    "message" TEXT NOT NULL DEFAULT '',
    "messageHidden" BOOLEAN NOT NULL DEFAULT false,
    "nameHidden" BOOLEAN NOT NULL DEFAULT false,
    "moderationReason" TEXT,
    "status" "DonationStatus" NOT NULL DEFAULT 'PENDING',
    "paymentMethod" TEXT,
    "paidAt" TIMESTAMP(3),
    "alertAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Donation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DonationPage_slug_key" ON "DonationPage"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "DonationPage_overlayToken_key" ON "DonationPage"("overlayToken");

-- CreateIndex
CREATE UNIQUE INDEX "Donation_orderId_key" ON "Donation"("orderId");

-- CreateIndex
CREATE INDEX "Donation_recipientId_status_paidAt_idx" ON "Donation"("recipientId", "status", "paidAt");

-- CreateIndex
CREATE INDEX "Donation_recipientId_alertAt_idx" ON "Donation"("recipientId", "alertAt");

-- AddForeignKey
ALTER TABLE "DonationPage" ADD CONSTRAINT "DonationPage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Donation" ADD CONSTRAINT "Donation_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

