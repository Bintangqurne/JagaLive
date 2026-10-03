import { History } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

export default function SessionNotFound() {
  return (
    <Card className="border-dashed">
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <History />
          </EmptyMedia>
          <EmptyTitle>Sesi tidak ditemukan</EmptyTitle>
          <EmptyDescription>Sesi ini tidak ada, atau bukan milik akunmu.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild>
            <Link href="/dashboard/sessions">Lihat semua sesi</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </Card>
  );
}
