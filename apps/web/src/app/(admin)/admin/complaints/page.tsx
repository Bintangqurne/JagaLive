import type { Metadata } from "next";

import { ComplaintsTable } from "@/components/admin/complaints-table";
import { PageHeader } from "@/components/dashboard/page-header";
import { getComplaints } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Pengaduan" };

export default async function AdminComplaintsPage() {
  await requireAdmin();
  const rows = await getComplaints();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Pengaduan" description="Laporan kreator: salah deteksi, spam yang lolos, bug, dan masalah akun. Balasan dan status tampil di halaman Pengaduan kreator." />
      <ComplaintsTable rows={rows} />
    </div>
  );
}
