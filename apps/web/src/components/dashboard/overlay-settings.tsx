"use client";

import { RefreshCw, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { resetOverlayToken, sendTestAlert } from "@/lib/donations/actions";

import { UrlRow } from "./donation-settings";

interface OverlaySettingsProps {
  baseUrl: string;
  overlayToken: string;
  alertDurationSec: number;
}

/** Pratinjau overlay, alert uji, URL untuk OBS, dan reset token. */
export function OverlaySettings({
  baseUrl,
  overlayToken,
  alertDurationSec,
}: OverlaySettingsProps) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [resetOpen, setResetOpen] = React.useState(false);
  const [testMessage, setTestMessage] = React.useState(
    "Semangat terus kak, lanjutkan!",
  );

  function sendTest() {
    startTransition(async () => {
      const result = await sendTestAlert({
        message: testMessage,
        amount: 25_000,
      });
      if (result.ok)
        toast.success("Alert uji dikirim. Lihat di jendela overlay.");
      else toast.error(result.error);
    });
  }

  function reset() {
    startTransition(async () => {
      const result = await resetOverlayToken();
      setResetOpen(false);
      if (result.ok) {
        toast.success(
          "URL overlay baru dibuat. Perbarui browser source di OBS.",
        );
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Alert di layar live (OBS)</CardTitle>
          <CardDescription>
            Lihat langkah pemasangan di bawah, lalu tekan{" "}
            <strong>Kirim alert uji</strong> untuk mengecek tampilan dan
            suaranya.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field>
              <FieldLabel>Pratinjau langsung</FieldLabel>
              {/* Overlay yang sama dengan di OBS, dimuat di sini: alert uji terlihat tanpa pindah tab. */}
              <iframe
                title="Pratinjau alert donasi"
                src={`/overlay/${overlayToken}/alert?preview=1`}
                className="aspect-video w-full rounded-xl border bg-neutral-900"
                data-testid="overlay-preview"
              />
              <FieldDescription>
                Alert tampil sekitar {alertDurationSec} detik lalu hilang. Tekan{" "}
                <strong>Kirim alert uji</strong> dan lihat di kotak ini. Suara
                hanya dibacakan untuk donasi yang berisi pesan dan nominalnya
                mencapai minimal TTS.
              </FieldDescription>
            </Field>
            <UrlRow
              label="URL alert"
              url={`${baseUrl}/overlay/${overlayToken}/alert`}
              secret
            />
            <UrlRow
              label="URL live chat bersih"
              url={`${baseUrl}/overlay/${overlayToken}/chat`}
              hint="Live chat yang sudah disaring JagaLive: spam judol tidak pernah tampil. Di OBS: lebar 450, tinggi 600. Tambah ?max=15 untuk jumlah pesan."
              secret
            />
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <Field className="flex-1">
                <FieldLabel htmlFor="test-message">Pesan alert uji</FieldLabel>
                <Input
                  id="test-message"
                  value={testMessage}
                  onChange={(e) => setTestMessage(e.target.value)}
                  maxLength={255}
                />
                <FieldDescription>
                  Coba pesan promosi judi untuk melihat bagaimana pesan
                  disembunyikan.
                </FieldDescription>
              </Field>
              <Button
                type="button"
                variant="outline"
                onClick={sendTest}
                disabled={pending}
                data-testid="send-test-alert"
              >
                <Send />
                Kirim alert uji
              </Button>
            </div>
          </FieldGroup>
        </CardContent>
        <CardFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setResetOpen(true)}
            disabled={pending}
          >
            <RefreshCw />
            Buat URL overlay baru
          </Button>
        </CardFooter>
      </Card>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Buat URL overlay baru?"
        desc="URL lama langsung tidak berlaku. Kamu perlu memperbarui browser source di OBS dengan URL yang baru."
        confirmText="Buat baru"
        isLoading={pending}
        handleConfirm={reset}
      />
    </div>
  );
}
