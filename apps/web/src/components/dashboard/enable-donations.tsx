"use client";

import { Heart, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { enableDonationPage } from "@/lib/donations/actions";

export function EnableDonations() {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  function enable() {
    startTransition(async () => {
      const result = await enableDonationPage();
      if (result.ok) {
        toast.success("Halaman donasi aktif.");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Terima donasi dari penonton</CardTitle>
        <CardDescription>
          Buat halaman donasi pribadi. Donasi muncul sebagai alert di layar live lewat OBS, dan pesan berisi promosi judi otomatis disembunyikan.
          Pembayaran memakai Midtrans (mode uji, tanpa uang sungguhan).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button onClick={enable} disabled={pending} data-testid="enable-donations">
          {pending ? <Loader2 className="animate-spin" /> : <Heart />}
          Aktifkan halaman donasi
        </Button>
      </CardContent>
    </Card>
  );
}
