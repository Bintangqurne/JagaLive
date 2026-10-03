import type { Metadata } from "next";

import { TransactionsTable } from "@/components/admin/transactions-table";
import { PageHeader } from "@/components/dashboard/page-header";
import { getTransactions } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Transaksi" };

export default async function AdminTransactionsPage() {
  await requireAdmin();
  const rows = await getTransactions();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Transaksi" description="Semua pembayaran paket. Transaksi Lunas bisa di-refund (simulasi)." />
      <TransactionsTable rows={rows} />
    </div>
  );
}
