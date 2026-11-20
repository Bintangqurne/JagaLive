-- Saklar bot per channel: bot hanya memanggil YouTube API saat diaktifkan kreator (mati = 0 unit kuota).
ALTER TABLE "Channel" DROP COLUMN "liveCheckRequestedAt";
ALTER TABLE "Channel" ADD COLUMN "botEnabled" BOOLEAN NOT NULL DEFAULT false;
