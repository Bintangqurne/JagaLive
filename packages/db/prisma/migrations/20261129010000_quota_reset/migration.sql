-- Kuota jam live paket berbayar direset tiap bulan (paket tahunan sebelumnya hanya punya satu kuota untuk setahun).
ALTER TABLE "Subscription" ADD COLUMN "quotaResetAt" TIMESTAMP(3);
-- Token Snap disimpan supaya pembayaran yang tertunda bisa dilanjutkan.
ALTER TABLE "Transaction" ADD COLUMN "snapToken" TEXT;
