import { Lock } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

interface LockedCardProps {
  title: string;
  description: string;
  /** Nama paket saat ini, untuk teks ajakan naik paket. */
  planName: string;
}

/** Pengganti fitur yang tidak termasuk paket pengguna, dengan ajakan naik paket. */
export function LockedCard({ title, description, planName }: LockedCardProps) {
  return (
    <Card className="border-dashed" data-testid="locked-card">
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Lock />
          </EmptyMedia>
          <EmptyTitle>{title}</EmptyTitle>
          <EmptyDescription>
            {description} Tidak termasuk paket {planName}.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild>
            <Link href="/dashboard/billing">Lihat paket</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </Card>
  );
}
