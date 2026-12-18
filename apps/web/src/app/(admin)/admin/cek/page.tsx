import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/dashboard/page-header";
import { ScanTool } from "@/components/scan/scan-tool";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Cek Video YouTube" };

export default async function AdminCekVideoPage() {
  await requireAdmin();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Cek Video YouTube"
        description="Tempel link video YouTube mana pun untuk memeriksa spam judi online dan komentar seragam dari banyak akun (indikasi buzzer)."
      />
      <Suspense>
        <ScanTool />
      </Suspense>
    </div>
  );
}
