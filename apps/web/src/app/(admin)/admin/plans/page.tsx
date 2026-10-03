import type { Metadata } from "next";

import { PlansManager } from "@/components/admin/plans-manager";
import { PageHeader } from "@/components/dashboard/page-header";
import { getPlans } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Paket" };

export default async function AdminPlansPage() {
  await requireAdmin();
  const plans = await getPlans();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Paket" description="Harga, kuota, dan fitur tiap paket. Perubahan langsung tampil di halaman harga." />
      <PlansManager plans={plans} />
    </div>
  );
}
