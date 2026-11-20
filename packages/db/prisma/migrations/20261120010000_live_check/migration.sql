-- Tombol "Cek sekarang": worker mencari siaran segera dan sementara mengecek lebih sering.
ALTER TABLE "Channel" ADD COLUMN "liveCheckRequestedAt" TIMESTAMP(3);
