import type { Metadata } from "next";

import { PageHeader } from "@/components/dashboard/page-header";
import { SessionsTable } from "@/components/dashboard/sessions-table";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { getSessions } from "@/lib/dashboard/queries";

export const metadata: Metadata = { title: "Sesi Live" };

export default async function SessionsPage() {
  const user = await requireOnboardedCreator();
  const sessions = await getSessions(user.id);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Sesi Live" description="Riwayat sesi live yang dijaga JagaLive. Klik judul sesi untuk melihat detailnya." />
      <SessionsTable sessions={sessions} />
    </div>
  );
}
