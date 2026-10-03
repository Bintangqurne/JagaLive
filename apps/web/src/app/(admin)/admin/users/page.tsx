import type { Metadata } from "next";

import { UsersTable } from "@/components/admin/users-table";
import { PageHeader } from "@/components/dashboard/page-header";
import { getPlanOptions, getUsers } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Pengguna" };

export default async function AdminUsersPage() {
  const admin = await requireAdmin();
  const [rows, plans] = await Promise.all([getUsers(), getPlanOptions()]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Pengguna" description="Semua akun. Suspend akun bermasalah atau ubah paket secara manual." />
      <UsersTable rows={rows} plans={plans} currentAdminId={admin.id} />
    </div>
  );
}
