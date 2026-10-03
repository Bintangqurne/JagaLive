import { Info } from "lucide-react";
import type { Metadata } from "next";

import { LogsTable } from "@/components/dashboard/logs-table";
import { PageHeader } from "@/components/dashboard/page-header";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { formatNumber } from "@/lib/dashboard/format";
import { getLogs, LOG_LIMIT } from "@/lib/dashboard/queries";

export const metadata: Metadata = { title: "Log Moderasi" };

export default async function LogsPage({ searchParams }: PageProps<"/dashboard/logs">) {
  const user = await requireOnboardedCreator();
  const params = await searchParams;
  const sessionId = typeof params.session === "string" ? params.session : undefined;
  const { rows, truncated } = await getLogs(user.id);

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
      <LogsTable rows={rows} initialSessionId={sessionId} />
    </div>
  );
}
