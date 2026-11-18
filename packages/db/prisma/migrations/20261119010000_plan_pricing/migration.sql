-- AlterTable
ALTER TABLE "Plan" ADD COLUMN     "donationFeePercent" INTEGER NOT NULL DEFAULT 5;

-- AlterTable
ALTER TABLE "Donation" ADD COLUMN     "platformFee" INTEGER;

-- Donasi lunas yang sudah ada dikunci pada tarif lama (5%).
UPDATE "Donation" SET "platformFee" = ROUND("amount" * 5 / 100.0) WHERE "status" = 'PAID' AND "isTest" = false;

-- Paket disesuaikan dengan kapasitas kuota YouTube API dan biaya donasi berjenjang.
UPDATE "Plan" SET "liveHoursQuota" = 5, "donationFeePercent" = 5, "description" = 'Untuk mencoba JagaLive di satu channel.' WHERE "name" = 'Free';
UPDATE "Plan" SET "liveHoursQuota" = 40, "maxChannels" = 2, "donationFeePercent" = 4 WHERE "name" = 'Pro';
UPDATE "Plan" SET "liveHoursQuota" = 200, "maxChannels" = 10, "donationFeePercent" = 3 WHERE "name" = 'Business';
