-- AlterTable
ALTER TABLE "DonationPage" ADD COLUMN     "alertSound" TEXT NOT NULL DEFAULT 'ting',
ADD COLUMN     "alertSoundVolume" INTEGER NOT NULL DEFAULT 80,
ADD COLUMN     "customSound" BYTEA,
ADD COLUMN     "customSoundName" TEXT,
ADD COLUMN     "customSoundType" TEXT,
ADD COLUMN     "ttsVoice" TEXT,
ADD COLUMN     "ttsVolume" INTEGER NOT NULL DEFAULT 100;

