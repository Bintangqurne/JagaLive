import type { Metadata } from "next";

import { PayoutsTable } from "@/components/admin/payouts-table";
import { PageHeader } from "@/components/dashboard/page-header";
import { getPayouts } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Penarikan" };

export default async function AdminPayoutsPage() {
  await requireAdmin();
  const rows = await getPayouts();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Penarikan" description="Permintaan penarikan saldo donasi kreator. Pencairan di sini simulasi: tidak ada transfer sungguhan." />
      <PayoutsTable rows={rows} />
    </div>
  );
}
