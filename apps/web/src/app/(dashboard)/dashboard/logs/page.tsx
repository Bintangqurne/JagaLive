import { Download, Info, Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AutoRefresh } from "@/components/dashboard/auto-refresh";
import { LogsTable } from "@/components/dashboard/logs-table";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { getEntitlements } from "@/lib/billing/entitlements";
import { formatNumber } from "@/lib/dashboard/format";
import { getLogs, hasActiveSession, LOG_LIMIT } from "@/lib/dashboard/queries";

export const metadata: Metadata = { title: "Log Moderasi" };

export default async function LogsPage({ searchParams }: PageProps<"/dashboard/logs">) {
  const user = await requireOnboardedCreator();
  const params = await searchParams;
  const sessionId = typeof params.session === "string" ? params.session : undefined;
  const entitlements = await getEntitlements(user.id);
  const [{ rows, truncated, hiddenByRetention }, live] = await Promise.all([getLogs(user.id, entitlements.retentionCutoff), hasActiveSession(user.id)]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Log Moderasi"
        description="Setiap pesan yang ditindak JagaLive. Batalkan tindakan yang keliru atau laporkan sebagai salah deteksi."
        actions={
          entitlements.analytics ? (
            <Button asChild variant="outline" size="sm">
              <a href={`/api/logs/export${sessionId ? `?session=${encodeURIComponent(sessionId)}` : ""}`} download data-testid="export-csv">
                <Download />
                Ekspor CSV
              </a>
            </Button>
          ) : (
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/billing" data-testid="export-csv-locked" title="Ekspor CSV tersedia di paket dengan analitik">
                <Lock />
                Ekspor CSV (Pro)
              </Link>
            </Button>
          )
        }
      />
      {live ? (
        <>
          {/* Selama live, tindakan baru dari worker langsung muncul tanpa memuat ulang manual. */}
          <AutoRefresh intervalMs={5_000} />
          <p className="flex items-center gap-2 text-xs font-medium text-emerald-600 dark:text-emerald-400" data-testid="logs-live">
            <span className="size-2 animate-pulse rounded-full bg-emerald-500" aria-hidden="true" />
            Sedang live: log diperbarui otomatis tiap 5 detik.
          </p>
        </>
      ) : null}
      {truncated ? (
        <p className="text-muted-foreground flex items-center gap-2 text-xs">
          <Info className="size-4" aria-hidden="true" />
          Menampilkan {formatNumber(LOG_LIMIT)} log terbaru.
        </p>
      ) : null}
      <p className="text-muted-foreground text-xs" data-testid="retention-info">
        Log disimpan {entitlements.logRetentionDays} hari (paket {entitlements.planName}).
        {hiddenByRetention > 0
          ? ` ${formatNumber(hiddenByRetention)} log yang lebih lama disembunyikan. Naikkan paket untuk masa simpan lebih panjang.`
          : ""}
      </p>
      <LogsTable rows={rows} initialSessionId={sessionId} />
    </div>
  );
}
