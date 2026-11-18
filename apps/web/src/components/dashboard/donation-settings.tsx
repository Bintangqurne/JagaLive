"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Copy, ExternalLink } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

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
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { saveDonationPage } from "@/lib/donations/actions";
import {
  donationPageSchema,
  type DonationPageValues,
} from "@/lib/donations/schemas";

const number = {
  setValueAs: (v: string) => (v === "" ? Number.NaN : Number(v)),
};

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Disalin ke clipboard.");
  } catch {
    toast.error("Gagal menyalin. Salin manual dari kolom.");
  }
}

export function UrlRow({
  label,
  url,
  hint,
  secret,
}: {
  label: string;
  url: string;
  hint?: string;
  secret?: boolean;
}) {
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <div className="flex gap-2">
        <Input
          readOnly
          value={url}
          className="font-mono text-xs"
          onFocus={(e) => e.currentTarget.select()}
          aria-label={label}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => copy(url)}
          aria-label={`Salin ${label}`}
        >
          <Copy />
        </Button>
        <Button type="button" variant="outline" size="icon" asChild>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Buka ${label}`}
          >
            <ExternalLink />
          </a>
        </Button>
      </div>
      {hint ? <FieldDescription>{hint}</FieldDescription> : null}
      {secret ? (
        <FieldDescription>
          Rahasiakan URL ini: siapa pun yang memegangnya bisa melihat alert
          donasimu.
        </FieldDescription>
      ) : null}
    </Field>
  );
}

interface DonationSettingsProps {
  baseUrl: string;
  defaultValues: DonationPageValues;
}

export function DonationSettings({
  baseUrl,
  defaultValues,
}: DonationSettingsProps) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const form = useForm<DonationPageValues>({
    resolver: zodResolver(donationPageSchema),
    defaultValues,
  });
  const slug = useWatch({ control: form.control, name: "slug" });

  function onSubmit(values: DonationPageValues) {
    startTransition(async () => {
      const result = await saveDonationPage(values);
      if (result.ok) {
        toast.success("Pengaturan donasi disimpan.");
        form.reset(values);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  const savedSlug = defaultValues.slug;
  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Halaman donasi</CardTitle>
          <CardDescription>
            Bagikan tautan ini ke penonton. Pembayaran lewat Midtrans (mode uji,
            tanpa uang sungguhan).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <UrlRow
              label="Tautan halaman donasi"
              url={`${baseUrl}/d/${savedSlug}`}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={!!form.formState.errors.slug}>
                <FieldLabel htmlFor="don-slug">Nama di tautan</FieldLabel>
                <Input
                  id="don-slug"
                  {...form.register("slug")}
                  aria-invalid={!!form.formState.errors.slug}
                />
                <FieldDescription>
                  {baseUrl}/d/{slug || "…"}
                </FieldDescription>
                <FieldError errors={[form.formState.errors.slug]} />
              </Field>
              <Field data-invalid={!!form.formState.errors.displayName}>
                <FieldLabel htmlFor="don-name">Nama tampil</FieldLabel>
                <Input id="don-name" {...form.register("displayName")} />
                <FieldError errors={[form.formState.errors.displayName]} />
              </Field>
            </div>
            <Field data-invalid={!!form.formState.errors.bio}>
              <FieldLabel htmlFor="don-bio">
                Sapaan singkat (opsional)
              </FieldLabel>
              <Input
                id="don-bio"
                {...form.register("bio")}
                placeholder="Terima kasih sudah mendukung channel ini!"
              />
              <FieldError errors={[form.formState.errors.bio]} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field data-invalid={!!form.formState.errors.minAmount}>
                <FieldLabel htmlFor="don-min">Donasi minimal (Rp)</FieldLabel>
                <Input
                  id="don-min"
                  type="number"
                  inputMode="numeric"
                  {...form.register("minAmount", number)}
                />
                <FieldError errors={[form.formState.errors.minAmount]} />
              </Field>
              <Field data-invalid={!!form.formState.errors.alertMinAmount}>
                <FieldLabel htmlFor="don-alert-min">
                  Minimal tampil sebagai alert (Rp)
                </FieldLabel>
                <Input
                  id="don-alert-min"
                  type="number"
                  inputMode="numeric"
                  {...form.register("alertMinAmount", number)}
                />
                <FieldError errors={[form.formState.errors.alertMinAmount]} />
              </Field>
              <Field data-invalid={!!form.formState.errors.alertDurationSec}>
                <FieldLabel htmlFor="don-duration">
                  Lama alert (detik)
                </FieldLabel>
                <Input
                  id="don-duration"
                  type="number"
                  inputMode="numeric"
                  {...form.register("alertDurationSec", number)}
                />
                <FieldError errors={[form.formState.errors.alertDurationSec]} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Controller
                control={form.control}
                name="ttsEnabled"
                render={({ field }) => (
                  <Field
                    orientation="horizontal"
                    className="rounded-xl border p-3"
                  >
                    <Switch
                      id="don-tts"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                    <FieldContent>
                      <FieldLabel htmlFor="don-tts">
                        Bacakan pesan (text-to-speech)
                      </FieldLabel>
                      <FieldDescription>
                        Pesan yang disembunyikan moderasi tidak pernah
                        dibacakan.
                      </FieldDescription>
                    </FieldContent>
                  </Field>
                )}
              />
              <Field data-invalid={!!form.formState.errors.ttsMinAmount}>
                <FieldLabel htmlFor="don-tts-min">
                  Minimal untuk dibacakan (Rp)
                </FieldLabel>
                <Input
                  id="don-tts-min"
                  type="number"
                  inputMode="numeric"
                  {...form.register("ttsMinAmount", number)}
                />
                <FieldError errors={[form.formState.errors.ttsMinAmount]} />
              </Field>
            </div>
            <Controller
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <Field
                  orientation="horizontal"
                  className="rounded-xl border p-3"
                >
                  <Switch
                    id="don-active"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                  <FieldContent>
                    <FieldLabel htmlFor="don-active">
                      Halaman donasi aktif
                    </FieldLabel>
                    <FieldDescription>
                      Nonaktifkan untuk berhenti menerima donasi sementara.
                    </FieldDescription>
                  </FieldContent>
                </Field>
              )}
            />
          </FieldGroup>
        </CardContent>
        <CardFooter>
          <Button
            type="submit"
            disabled={pending || !form.formState.isDirty}
            data-testid="donation-save"
          >
            Simpan pengaturan
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
