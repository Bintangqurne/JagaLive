"use client";

import { Loader2, Play, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { removeCustomSound, saveAlertSound } from "@/lib/donations/actions";
import { ALERT_SOUNDS, playPresetSound, playUrl, type AlertSoundId } from "@/lib/donations/alert-sounds";
import type { AlertSoundValues } from "@/lib/donations/schemas";
import type { VoiceOption } from "@/lib/donations/tts";
import { cn } from "@/lib/utils";

interface AlertSoundSettingsProps {
  overlayToken: string;
  defaultValues: AlertSoundValues;
  customSoundName: string | null;
  voices: VoiceOption[];
}

const AUTO = "auto";

function Volume({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (v: number) => void }) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>
        {label}: <span className="tabular-nums">{value}%</span>
      </FieldLabel>
      <input id={id} type="range" min={0} max={100} step={5} value={value} onChange={(e) => onChange(Number(e.target.value))} className="accent-primary w-full" />
    </Field>
  );
}

export function AlertSoundSettings({ overlayToken, defaultValues, customSoundName, voices }: AlertSoundSettingsProps) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [values, setValues] = React.useState<AlertSoundValues>(defaultValues);
  const [uploading, setUploading] = React.useState(false);
  const [sampling, setSampling] = React.useState(false);
  const fileInput = React.useRef<HTMLInputElement>(null);
  const set = <K extends keyof AlertSoundValues>(key: K, value: AlertSoundValues[K]) => setValues((v) => ({ ...v, [key]: value }));
  const dirty = JSON.stringify(values) !== JSON.stringify(defaultValues);

  function preview(sound: AlertSoundId) {
    if (sound === "custom") void playUrl(`/api/overlay/${encodeURIComponent(overlayToken)}/sound?v=${Date.now()}`, values.alertSoundVolume);
    else void playPresetSound(sound, values.alertSoundVolume);
  }

  async function upload(file: File) {
    if (file.size > 1024 * 1024) {
      toast.error("Ukuran maksimal 1 MB.");
      return;
    }
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/donations/sound", { method: "POST", body });
      const result = (await response.json().catch(() => ({}))) as { error?: string; name?: string };
      if (!response.ok) {
        toast.error(result.error ?? "Gagal mengunggah suara.");
        return;
      }
      toast.success(`Suara "${result.name}" diunggah dan dipakai.`);
      set("alertSound", "custom");
      router.refresh();
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function remove() {
    startTransition(async () => {
      const result = await removeCustomSound();
      if (result.ok) {
        toast.success("Suara unggahan dihapus.");
        if (values.alertSound === "custom") set("alertSound", "ting");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  async function sampleVoice() {
    setSampling(true);
    try {
      const response = await fetch(`/api/donations/voice-sample?voice=${encodeURIComponent(values.ttsVoice ?? "")}`);
      if (!response.ok) {
        toast.error("Contoh suara tidak tersedia. Pastikan GOOGLE_TTS_API_KEY atau layanan suara lokal aktif.");
        return;
      }
      const url = URL.createObjectURL(await response.blob());
      await playUrl(url, values.ttsVolume);
      URL.revokeObjectURL(url);
    } finally {
      setSampling(false);
    }
  }

  function save() {
    startTransition(async () => {
      const result = await saveAlertSound(values);
      if (result.ok) {
        toast.success("Pengaturan suara disimpan. Berlaku untuk alert berikutnya.");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Suara alert</CardTitle>
        <CardDescription>Bunyi saat alert muncul, lalu pesan donasi dibacakan. Tekan ▶ untuk mendengar.</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <Field>
            <FieldLabel>Efek suara saat alert muncul</FieldLabel>
            <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Efek suara">
              {ALERT_SOUNDS.map((sound) => {
                const disabled = sound.id === "custom" && !customSoundName;
                const selected = values.alertSound === sound.id;
                return (
                  <div
                    key={sound.id}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border p-2.5 text-sm",
                      selected ? "border-primary bg-primary/5" : "hover:bg-muted/40",
                      disabled && "opacity-50",
                    )}
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={disabled}
                      onClick={() => set("alertSound", sound.id)}
                      className="flex-1 text-left"
                      data-testid={`sound-${sound.id}`}
                    >
                      {sound.label}
                    </button>
                    {sound.id !== "none" && !disabled ? (
                      <Button type="button" variant="ghost" size="icon" className="size-7" onClick={() => preview(sound.id)} aria-label={`Dengar ${sound.label}`}>
                        <Play />
                      </Button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </Field>

          <Field>
            <FieldLabel>Suara sendiri</FieldLabel>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInput}
                type="file"
                accept="audio/mpeg,audio/wav,audio/ogg,.mp3,.wav,.ogg"
                className="hidden"
                data-testid="sound-file"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void upload(file);
                }}
              />
              <Button type="button" variant="outline" disabled={uploading} onClick={() => fileInput.current?.click()}>
                {uploading ? <Loader2 className="animate-spin" /> : <Upload />}
                Unggah MP3/WAV/OGG
              </Button>
              {customSoundName ? (
                <>
                  <span className="text-muted-foreground text-sm" data-testid="custom-sound-name">
                    {customSoundName}
                  </span>
                  <Button type="button" variant="ghost" size="icon" className="size-8" disabled={pending} onClick={remove} aria-label="Hapus suara unggahan">
                    <Trash2 />
                  </Button>
                </>
              ) : null}
            </div>
            <FieldDescription>Maksimal 1 MB. Sebaiknya pendek (1–3 detik).</FieldDescription>
          </Field>

          <Volume id="sound-volume" label="Volume efek" value={values.alertSoundVolume} onChange={(v) => set("alertSoundVolume", v)} />

          <Field>
            <FieldLabel htmlFor="tts-voice">Suara pembaca</FieldLabel>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select value={values.ttsVoice ?? AUTO} onValueChange={(v) => set("ttsVoice", v === AUTO ? null : v)}>
                <SelectTrigger id="tts-voice" className="sm:flex-1" data-testid="tts-voice">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={AUTO}>Otomatis (perempuan, kualitas terbaik)</SelectItem>
                  {voices.map((voice) => (
                    <SelectItem key={voice.name} value={voice.name}>
                      {voice.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button type="button" variant="outline" disabled={sampling} onClick={() => void sampleVoice()} data-testid="voice-sample">
                {sampling ? <Loader2 className="animate-spin" /> : <Play />}
                Dengar contoh
              </Button>
            </div>
            <FieldDescription>
              {voices.length > 0
                ? `${voices.length} suara Google Bahasa Indonesia tersedia.`
                : "Pilihan suara Google muncul bila GOOGLE_TTS_API_KEY diisi; tanpa itu dipakai suara lokal/browser."}
            </FieldDescription>
          </Field>

          <Volume id="tts-volume" label="Volume pembaca" value={values.ttsVolume} onChange={(v) => set("ttsVolume", v)} />
        </FieldGroup>
      </CardContent>
      <CardFooter>
        <Button onClick={save} disabled={pending || !dirty} data-testid="sound-save">
          Simpan suara
        </Button>
      </CardFooter>
    </Card>
  );
}
