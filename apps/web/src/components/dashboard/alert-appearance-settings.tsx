"use client";

import { formatRupiah } from "@jagalive/shared";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { removeAlertImage, saveAlertAppearance } from "@/lib/donations/actions";
import {
  ALERT_ANIMATIONS,
  ALERT_POSITIONS,
  ANIMATION_LABEL,
  COLOR_PRESETS,
  MAX_SCALE,
  MIN_SCALE,
  POSITION_LABEL,
  type AlertAnimation,
  type AlertPosition,
  type ImageSlot,
} from "@/lib/donations/alert-style";
import type { AlertAppearanceValues } from "@/lib/donations/schemas";
import { cn } from "@/lib/utils";

export interface AlertImageInfo {
  name: string;
  /** URL pratinjau (memuat versi supaya tidak tertahan cache). */
  url: string;
}

interface AlertAppearanceSettingsProps {
  defaultValues: AlertAppearanceValues;
  images: Record<ImageSlot, AlertImageInfo | null>;
}

const SLOT_COPY: Record<ImageSlot, { title: string; hint: string }> = {
  default: { title: "Gambar untuk semua donasi", hint: "Tampil di atas kartu alert." },
  special: { title: "Gambar spesial", hint: "Menggantikan gambar biasa untuk donasi besar." },
};

export function AlertAppearanceSettings({ defaultValues, images }: AlertAppearanceSettingsProps) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [values, setValues] = React.useState<AlertAppearanceValues>(defaultValues);
  const [uploading, setUploading] = React.useState<ImageSlot | null>(null);
  const inputs = { default: React.useRef<HTMLInputElement>(null), special: React.useRef<HTMLInputElement>(null) };
  const set = <K extends keyof AlertAppearanceValues>(key: K, value: AlertAppearanceValues[K]) => setValues((v) => ({ ...v, [key]: value }));
  const dirty = JSON.stringify(values) !== JSON.stringify(defaultValues);

  async function upload(slot: ImageSlot, file: File) {
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Ukuran maksimal 2 MB.");
      return;
    }
    setUploading(slot);
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("slot", slot);
      const response = await fetch("/api/donations/image", { method: "POST", body });
      const result = (await response.json().catch(() => ({}))) as { error?: string; name?: string };
      if (!response.ok) {
        toast.error(result.error ?? "Gagal mengunggah gambar.");
        return;
      }
      toast.success(`Gambar "${result.name}" diunggah.`);
      router.refresh();
    } finally {
      setUploading(null);
      const input = inputs[slot].current;
      if (input) input.value = "";
    }
  }

  function remove(slot: ImageSlot) {
    startTransition(async () => {
      const result = await removeAlertImage(slot);
      if (result.ok) {
        toast.success("Gambar dihapus.");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  function save() {
    startTransition(async () => {
      const result = await saveAlertAppearance(values);
      if (result.ok) {
        toast.success("Tampilan alert disimpan. Berlaku untuk alert berikutnya.");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  const sample = images.default?.url ?? null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Tampilan alert</CardTitle>
        <CardDescription>Posisi, warna, animasi, ukuran, dan gambar/GIF. Simpan lalu tekan Kirim alert uji untuk melihatnya di overlay.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <FieldGroup>
          <Field>
            <FieldLabel>Posisi di layar</FieldLabel>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Posisi alert">
              {ALERT_POSITIONS.map((position) => (
                <button
                  key={position}
                  type="button"
                  role="radio"
                  aria-checked={values.alertPosition === position}
                  onClick={() => set("alertPosition", position as AlertPosition)}
                  className={cn("rounded-xl border p-2.5 text-sm", values.alertPosition === position ? "border-primary bg-primary/5" : "hover:bg-muted/40")}
                  data-testid={`position-${position}`}
                >
                  {POSITION_LABEL[position]}
                </button>
              ))}
            </div>
          </Field>

          <Field>
            <FieldLabel htmlFor="alert-color">Warna</FieldLabel>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_PRESETS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => set("alertColor", color)}
                  aria-label={`Warna ${color}`}
                  className={cn("size-8 rounded-full border-2", values.alertColor.toUpperCase() === color ? "border-foreground" : "border-transparent")}
                  style={{ background: color }}
                />
              ))}
              <input
                id="alert-color"
                type="color"
                value={values.alertColor}
                onChange={(e) => set("alertColor", e.target.value.toUpperCase())}
                className="size-8 cursor-pointer rounded-full border bg-transparent p-0"
                data-testid="alert-color"
              />
            </div>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="alert-animation">Animasi masuk</FieldLabel>
              <Select value={values.alertAnimation} onValueChange={(v) => set("alertAnimation", v as AlertAnimation)}>
                <SelectTrigger id="alert-animation" data-testid="alert-animation">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ALERT_ANIMATIONS.map((a) => (
                    <SelectItem key={a} value={a}>
                      {ANIMATION_LABEL[a]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="alert-scale">
                Ukuran: <span className="tabular-nums">{values.alertScale}%</span>
              </FieldLabel>
              <input
                id="alert-scale"
                type="range"
                min={MIN_SCALE}
                max={MAX_SCALE}
                step={5}
                value={values.alertScale}
                onChange={(e) => set("alertScale", Number(e.target.value))}
                className="accent-primary w-full"
              />
            </Field>
          </div>

          {(["default", "special"] as const).map((slot) => (
            <Field key={slot}>
              <FieldLabel>{SLOT_COPY[slot].title}</FieldLabel>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={inputs[slot]}
                  type="file"
                  accept="image/png,image/jpeg,image/gif,image/webp"
                  className="hidden"
                  data-testid={`image-file-${slot}`}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void upload(slot, file);
                  }}
                />
                <Button type="button" variant="outline" disabled={uploading !== null} onClick={() => inputs[slot].current?.click()}>
                  {uploading === slot ? <Loader2 className="animate-spin" /> : <ImagePlus />}
                  Unggah PNG/JPG/GIF/WEBP
                </Button>
                {images[slot] ? (
                  <>
                    <span className="text-muted-foreground max-w-48 truncate text-sm" data-testid={`image-name-${slot}`}>
                      {images[slot]!.name}
                    </span>
                    <Button type="button" variant="ghost" size="icon" className="size-8" disabled={pending} onClick={() => remove(slot)} aria-label={`Hapus ${SLOT_COPY[slot].title.toLowerCase()}`}>
                      <Trash2 />
                    </Button>
                  </>
                ) : null}
              </div>
              {slot === "special" ? (
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground text-sm whitespace-nowrap">Dipakai untuk donasi mulai Rp</span>
                  <Input
                    type="number"
                    inputMode="numeric"
                    className="max-w-40"
                    placeholder="mis. 50000"
                    value={values.specialImageMinAmount ?? ""}
                    onChange={(e) => set("specialImageMinAmount", e.target.value === "" ? null : Number(e.target.value))}
                    aria-label="Nominal minimal gambar spesial"
                    data-testid="special-min"
                  />
                </div>
              ) : null}
              <FieldDescription>{SLOT_COPY[slot].hint} Maksimal 2 MB; GIF ikut bergerak.</FieldDescription>
            </Field>
          ))}
        </FieldGroup>

        {/* Pratinjau statis: berubah langsung saat pilihan diubah, sebelum disimpan. */}
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Pratinjau</span>
          <div
            className={cn(
              "flex aspect-video justify-center overflow-hidden rounded-xl border bg-neutral-900 p-3",
              values.alertPosition === "top" ? "items-start" : values.alertPosition === "center" ? "items-center" : "items-end",
            )}
          >
            <div
              className="w-3/4 overflow-hidden rounded-lg text-center text-white shadow-lg"
              style={{ background: values.alertColor, transform: `scale(${values.alertScale / 100})`, transformOrigin: "center" }}
              data-testid="appearance-preview"
            >
              {sample ? (
                // eslint-disable-next-line @next/next/no-img-element -- pratinjau gambar unggahan
                <img src={sample} alt="" className="mx-auto mt-1.5 max-h-10 w-auto" />
              ) : null}
              <p className="px-2 pt-1.5 text-[10px] font-semibold">Budi memberi</p>
              <p className="px-2 text-sm font-extrabold">{formatRupiah(25_000)}</p>
              <p className="bg-black/25 px-2 py-1 text-[10px]">Semangat terus kak!</p>
            </div>
          </div>
        </div>
      </CardContent>
      <CardFooter>
        <Button onClick={save} disabled={pending || !dirty} data-testid="appearance-save">
          Simpan tampilan
        </Button>
      </CardFooter>
    </Card>
  );
}
