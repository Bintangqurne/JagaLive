-- AlterTable
ALTER TABLE "DonationPage" ADD COLUMN     "alertAnimation" TEXT NOT NULL DEFAULT 'slide',
ADD COLUMN     "alertColor" TEXT NOT NULL DEFAULT '#0567FB',
ADD COLUMN     "alertPosition" TEXT NOT NULL DEFAULT 'bottom',
ADD COLUMN     "alertScale" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN     "specialImageMinAmount" INTEGER;

-- CreateTable
CREATE TABLE "AlertMedia" (
    "userId" TEXT NOT NULL,
    "slot" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AlertMedia_pkey" PRIMARY KEY ("userId","slot")
);

-- AddForeignKey
ALTER TABLE "AlertMedia" ADD CONSTRAINT "AlertMedia_userId_fkey" FOREIGN KEY ("userId") REFERENCES "DonationPage"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

