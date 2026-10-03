"use client";

import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

interface SegmentErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
  homeHref: string;
  homeLabel: string;
}

/** Tampilan galat di dalam shell dashboard/admin: sidebar dan header tetap ada, hanya isi halaman yang diganti. */
export function SegmentError({ error, reset, homeHref, homeLabel }: SegmentErrorProps) {
  React.useEffect(() => {
    console.error("[halaman]", error);
  }, [error]);

  return (
    <Card className="border-dashed" role="alert">
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <AlertTriangle />
          </EmptyMedia>
          <EmptyTitle>Halaman ini gagal dimuat</EmptyTitle>
          <EmptyDescription>
            Terjadi kesalahan saat mengambil data. Coba lagi; bila terus berulang, periksa koneksi database.
            {error.digest ? <span className="mt-1 block font-mono text-xs">Kode: {error.digest}</span> : null}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <div className="flex gap-2">
            <Button onClick={reset}>Coba lagi</Button>
            <Button asChild variant="outline">
              <Link href={homeHref}>{homeLabel}</Link>
            </Button>
          </div>
        </EmptyContent>
      </Empty>
    </Card>
  );
}
