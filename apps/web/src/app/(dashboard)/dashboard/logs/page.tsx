import { Info } from "lucide-react";
import type { Metadata } from "next";

import { LogsTable } from "@/components/dashboard/logs-table";
import { PageHeader } from "@/components/dashboard/page-header";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { getEntitlements } from "@/lib/billing/entitlements";
import { formatNumber } from "@/lib/dashboard/format";
import { getLogs, LOG_LIMIT } from "@/lib/dashboard/queries";

export const metadata: Metadata = { title: "Log Moderasi" };

export default async function LogsPage({ searchParams }: PageProps<"/dashboard/logs">) {
  const user = await requireOnboardedCreator();
  const params = await searchParams;
  const sessionId = typeof params.session === "string" ? params.session : undefined;
  const entitlements = await getEntitlements(user.id);
  const { rows, truncated, hiddenByRetention } = await getLogs(user.id, entitlements.retentionCutoff);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Log Moderasi"
        description="Setiap pesan yang ditindak JagaLive. Batalkan tindakan yang keliru atau laporkan sebagai salah deteksi."
      />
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
