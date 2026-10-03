import type { Metadata } from "next";

import { FpQueue } from "@/components/admin/fp-queue";
import { MessageTester } from "@/components/admin/message-tester";
import { RulesPanel } from "@/components/admin/rules-panel";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getFalsePositiveQueue, getRules } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Deteksi" };

const TABS = ["aturan", "laporan", "uji"] as const;

export default async function AdminDetectionPage({ searchParams }: PageProps<"/admin/detection">) {
  await requireAdmin();
  const params = await searchParams;
  const tab = TABS.find((t) => t === params.tab) ?? "aturan";
  const [rules, queue] = await Promise.all([getRules(), getFalsePositiveQueue()]);
  const active = rules.filter((r) => r.isActive).length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Deteksi"
        description={`${rules.length} aturan global (${active} aktif). Perubahan langsung dipakai mesin deteksi di semua channel.`}
      />
      <Tabs defaultValue={tab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="aturan">Aturan</TabsTrigger>
          <TabsTrigger value="laporan" className="gap-2">
            Laporan salah deteksi
            {queue.length > 0 ? <Badge className="h-5 min-w-5 rounded-full px-1.5">{queue.length}</Badge> : null}
          </TabsTrigger>
          <TabsTrigger value="uji">Uji pesan</TabsTrigger>
        </TabsList>
        <TabsContent value="aturan">
          <RulesPanel rules={rules} />
        </TabsContent>
        <TabsContent value="laporan">
          <FpQueue rows={queue} />
        </TabsContent>
        <TabsContent value="uji">
          <MessageTester />
        </TabsContent>
      </Tabs>
    </div>
  );
}
