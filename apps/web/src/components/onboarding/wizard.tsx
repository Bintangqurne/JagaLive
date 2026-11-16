"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ACTION_POLICY_PRESETS, POLICY_PRESET_IDS, SENSITIVITIES, SENSITIVITY_THRESHOLDS } from "@jagalive/shared";
import {
  Check,
  CircleAlert,
  CircleCheck,
  Copy,
  ImageIcon,
  Link2,
  Loader2,
  PlugZap,
  ShieldPlus,
  SlidersHorizontal,
  Tv,
  type LucideIcon,
} from "lucide-react";
import * as React from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import {
  completeOnboarding,
  confirmBotAdded,
  saveFilters,
  selectChannel,
  selectYoutubeChannel,
  testConnection,
  type ConnectionCheck,
} from "@/app/(onboarding)/onboarding/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  DEFAULT_FILTER_VALUES,
  filterFormSchema,
  SENSITIVITY_COPY,
  type ChannelOptionId,
  type FilterFormValues,
  type OnboardingStepId,
  type SampleChannel,
} from "@/lib/onboarding";
import { cn } from "@/lib/utils";

export interface WizardInitialState {
  /** Langkah tertinggi yang boleh dibuka (0–3). */
  maxStep: number;
  channelOptionId: string | null;
  filters: FilterFormValues | null;
  connected: boolean;
}

/** Akun yang masuk dengan Google: channel dan izin YouTube sungguhan (null = akun demo dengan channel contoh). */
export interface YoutubeStepState {
  /** Email akun Google yang memberi izin YouTube, atau null bila belum dihubungkan. */
  connectedAs: string | null;
  error: string | null;
}

interface StepConfig {
  id: OnboardingStepId;
  stepLabel: string;
  label: string;
  icon: LucideIcon;
}

// Rangka wizard mengikuti form multi-langkah template admin (add-product-2): sidebar langkah,
// progres, konten per langkah, dan footer Sebelumnya/Lanjut.
const DEMO_STEPS: StepConfig[] = [
  { id: "channel", stepLabel: "Langkah 1", label: "Pilih channel", icon: Tv },
  { id: "bot", stepLabel: "Langkah 2", label: "Tambah bot moderator", icon: ShieldPlus },
  { id: "filter", stepLabel: "Langkah 3", label: "Atur filter", icon: SlidersHorizontal },
  { id: "tes", stepLabel: "Langkah 4", label: "Tes koneksi", icon: PlugZap },
];

// Dengan izin YouTube resmi, tindakan dilakukan atas nama channel; tidak perlu akun bot moderator terpisah.
const YOUTUBE_STEPS: StepConfig[] = [
  { id: "channel", stepLabel: "Langkah 1", label: "Hubungkan channel", icon: Tv },
  { id: "bot", stepLabel: "Langkah 2", label: "Izin moderasi", icon: ShieldPlus },
  DEMO_STEPS[2]!,
  DEMO_STEPS[3]!,
];

function StepSectionIntro({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
      <p className="text-muted-foreground max-w-2xl text-sm">{description}</p>
    </div>
  );
}

function StepSidebar({
  steps: STEPS,
  current,
  maxStep,
  connected,
  onStepClick,
  progress,
}: {
  steps: StepConfig[];
  current: number;
  maxStep: number;
  connected: boolean;
  onStepClick: (index: number) => void;
  progress: number;
}) {
  const completedCount = Math.min(maxStep, STEPS.length - 1) + (connected && maxStep >= 3 ? 1 : 0);

  return (
    <div className="flex flex-col">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Progres</span>
          <span className="font-medium">{progress}%</span>
        </div>
        <Progress value={progress} className="h-2" />
        <div className="text-muted-foreground text-xs">
          {completedCount} dari {STEPS.length} langkah selesai. Progres tersimpan otomatis.
        </div>
      </div>

      <nav aria-label="Langkah onboarding" className="mt-6 flex flex-col gap-3">
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          const isCurrent = current === index;
          const isCompleted = index < maxStep || (index === 3 && connected);
          const isClickable = index <= maxStep;

          return (
            <div key={step.id} className="flex gap-3">
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  className={cn(
                    "flex size-9 items-center justify-center rounded-full border transition-colors",
                    isCurrent && "border-primary bg-primary text-primary-foreground",
                    isCompleted && !isCurrent && "border-primary/20 bg-primary/10 text-primary",
                    !isCurrent && !isCompleted && "text-muted-foreground bg-background",
                    !isClickable && !isCurrent && "opacity-60",
                  )}
                  onClick={() => onStepClick(index)}
                  disabled={!isClickable}
                  aria-current={isCurrent ? "step" : undefined}
                  aria-label={`${step.stepLabel}: ${step.label}`}
                >
                  {isCompleted ? <Check /> : <Icon />}
                </button>
                {index < STEPS.length - 1 ? (
                  <div className={cn("mt-2 h-8 w-px", isCompleted || isCurrent ? "bg-primary/40" : "bg-border")} />
                ) : null}
              </div>

              <button
                type="button"
                className={cn(
                  "flex min-w-0 flex-1 flex-col items-start rounded-xl px-1 py-1 text-left transition-colors",
                  isClickable ? "hover:text-foreground" : "cursor-not-allowed",
                )}
                onClick={() => onStepClick(index)}
                disabled={!isClickable}
              >
                <span className="text-muted-foreground text-[11px] font-medium tracking-[0.22em] uppercase">
                  {step.stepLabel}
                </span>
                <span className={cn("text-sm font-medium", isCurrent ? "text-foreground" : "text-muted-foreground")}>
                  {step.label}
                </span>
              </button>
            </div>
          );
        })}
      </nav>
    </div>
  );
}

function MobileProgress({ steps: STEPS, current, progress }: { steps: StepConfig[]; current: number; progress: number }) {
  const step = STEPS[current] ?? STEPS[0]!;
  return (
    <Card className="rounded-3xl xl:hidden">
      <CardContent className="flex flex-col gap-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium">{step.label}</p>
            <p className="text-muted-foreground text-sm">{step.stepLabel}</p>
          </div>
          <Badge variant="secondary">{progress}%</Badge>
        </div>
        <Progress value={progress} className="h-2" />
      </CardContent>
    </Card>
  );
}

function ScreenshotPlaceholder({ caption }: { caption: string }) {
  return (
    <figure>
      <div className="bg-muted/50 text-muted-foreground flex aspect-video flex-col items-center justify-center gap-2 rounded-xl border border-dashed">
        <ImageIcon className="size-7" aria-hidden="true" />
        <span className="text-xs">Placeholder screenshot</span>
      </div>
      <figcaption className="text-muted-foreground mt-2 text-center text-xs">{caption}</figcaption>
    </figure>
  );
}

export function OnboardingWizard({
  channels,
  botHandle,
  initial,
  youtube = null,
  notice = null,
}: {
  channels: SampleChannel[];
  botHandle: string;
  initial: WizardInitialState;
  youtube?: YoutubeStepState | null;
  /** Pesan setelah kembali dari halaman izin Google. */
  notice?: { tone: "success" | "error"; text: string } | null;
}) {
  const STEPS = youtube ? YOUTUBE_STEPS : DEMO_STEPS;
  const [current, setCurrent] = React.useState(initial.maxStep);
  const [maxStep, setMaxStep] = React.useState(initial.maxStep);
  const [channelOption, setChannelOption] = React.useState<string | null>(initial.channelOptionId);

  const [botConfirmed, setBotConfirmed] = React.useState(initial.maxStep >= 2);
  const [connected, setConnected] = React.useState(initial.connected);
  const [checks, setChecks] = React.useState<ConnectionCheck[]>([]);
  const [pending, startTransition] = React.useTransition();

  const form = useForm<FilterFormValues>({
    resolver: zodResolver(filterFormSchema),
    defaultValues: initial.filters ?? DEFAULT_FILTER_VALUES,
  });

  const progress = Math.round(((Math.min(maxStep, 3) + (connected ? 1 : 0)) / STEPS.length) * 100);

  function advance(next: number) {
    setMaxStep((value) => Math.max(value, next));
    setCurrent(next);
  }

  function run(action: () => Promise<{ ok: boolean; error?: string }>, next: number) {
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        toast.error(result.error ?? "Terjadi kesalahan. Coba lagi.");
        return;
      }
      advance(next);
    });
  }

  function handleNext() {
    if (current === 0) {
      if (!channelOption) return toast.error(youtube && !youtube.connectedAs ? "Hubungkan YouTube terlebih dahulu." : "Pilih salah satu channel.");
      return run(() => (youtube ? selectYoutubeChannel(channelOption) : selectChannel(channelOption as ChannelOptionId)), 1);
    }
    if (current === 1) {
      if (!botConfirmed) return toast.error("Centang dulu setelah bot ditambahkan sebagai moderator.");
      return run(() => confirmBotAdded(), 2);
    }
    if (current === 2) {
      return void form.handleSubmit((values) => run(() => saveFilters(values), 3))();
    }
    // Langkah 4: selesai
    startTransition(async () => {
      const result = await completeOnboarding();
      // completeOnboarding melakukan redirect saat sukses; hasil dikembalikan hanya saat gagal.
      if (result && !result.ok) toast.error(result.error);
    });
  }

  function handleTest() {
    startTransition(async () => {
      const result = await testConnection();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setChecks(result.checks);
      setConnected(result.connected);
      if (result.connected) toast.success(youtube ? "Koneksi ke YouTube berhasil." : "Koneksi berhasil (simulasi).");
      else toast.error("Ada pemeriksaan yang belum lolos. Lihat keterangannya di bawah.");
    });
  }

  async function copyHandle() {
    try {
      await navigator.clipboard.writeText(botHandle);
      toast.success("Handle bot disalin.");
    } catch {
      toast.error("Tidak bisa menyalin otomatis. Salin handle secara manual.");
    }
  }

  function renderYoutubeChannelStep(state: YoutubeStepState) {
    const connectHref = "/api/youtube/connect?next=/onboarding";
    if (!state.connectedAs) {
      return (
        <div className="flex flex-col gap-6">
          <StepSectionIntro
            title="Hubungkan channel YouTube-mu"
            description="JagaLive meminta izin “Kelola akun YouTube” supaya bisa membaca live chat dan menghapus spam atas nama channel-mu. Izin bisa kamu cabut kapan saja."
          />
          <Card className="rounded-2xl">
            <CardContent className="flex flex-col gap-4 pt-6">
              <ul className="text-muted-foreground space-y-2 text-sm">
                <li className="flex gap-2">
                  <Check className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  Yang dipakai: membaca live chat, menghapus pesan, dan memberi timeout/ban pada akun spam.
                </li>
                <li className="flex gap-2">
                  <Check className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  Tidak pernah: mengunggah, menghapus video, atau mengubah pengaturan channel-mu.
                </li>
                <li className="flex gap-2">
                  <Check className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  Izin disimpan terenkripsi dan bisa dicabut dari JagaLive atau myaccount.google.com/permissions.
                </li>
              </ul>
              <Button asChild size="lg" className="self-start" data-testid="connect-youtube">
                <a href={connectHref}>
                  <Link2 />
                  Hubungkan YouTube
                </a>
              </Button>
            </CardContent>
          </Card>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-6">
        <StepSectionIntro
          title="Pilih channel yang ingin dijaga"
          description="Daftar ini diambil langsung dari YouTube untuk akun Google yang memberi izin, jadi kepemilikan channel sudah terverifikasi."
        />
        <p className="text-muted-foreground text-sm">
          Terhubung sebagai <strong className="text-foreground">{state.connectedAs}</strong> ·{" "}
          <a href={connectHref} className="text-primary underline underline-offset-4">
            ganti akun
          </a>
        </p>
        {state.error ? (
          <p role="alert" className="border-destructive/40 bg-destructive/10 rounded-xl border px-4 py-3 text-sm">
            {state.error}
          </p>
        ) : channels.length === 0 ? (
          <p className="text-muted-foreground rounded-xl border px-4 py-3 text-sm">
            Akun Google ini belum punya channel YouTube. Buat channel dulu di YouTube, atau hubungkan akun lain.
          </p>
        ) : (
          <RadioGroup value={channelOption ?? ""} onValueChange={setChannelOption} className="grid gap-3" aria-label="Channel YouTube">
            {channels.map((channel) => (
              <label
                key={channel.optionId}
                htmlFor={`channel-${channel.optionId}`}
                className={cn(
                  "flex cursor-pointer items-center gap-4 rounded-2xl border p-4 transition-colors",
                  channelOption === channel.optionId ? "border-primary bg-primary/5" : "hover:bg-muted/40",
                )}
              >
                <RadioGroupItem id={`channel-${channel.optionId}`} value={channel.optionId} />
                {channel.thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={channel.thumbnail} alt="" referrerPolicy="no-referrer" className="size-12 rounded-full object-cover" />
                ) : (
                  <span className="bg-muted flex size-12 items-center justify-center rounded-full text-sm font-semibold uppercase">
                    {channel.title.slice(0, 2)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{channel.title}</p>
                  <p className="text-muted-foreground truncate text-sm">
                    {[channel.handle, channel.subscribers].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </label>
            ))}
          </RadioGroup>
        )}
      </div>
    );
  }

  function renderStepContent() {
    if (current === 0 && youtube) return renderYoutubeChannelStep(youtube);
    if (current === 1 && youtube) {
      return (
        <div className="flex flex-col gap-6">
          <StepSectionIntro
            title="Izin moderasi"
            description="Dengan izin YouTube resmi, JagaLive bertindak atas nama channel-mu. Tidak perlu menambahkan akun bot sebagai moderator."
          />
          <Card className="rounded-2xl">
            <CardContent className="flex flex-col gap-5 pt-6">
              <ul className="text-muted-foreground list-disc space-y-2 ps-5 text-sm">
                <li>Pesan spam dihapus dan akun pelanggar di-timeout atau di-ban sesuai pengaturan filter di langkah berikutnya.</li>
                <li>Di YouTube, tindakan itu tercatat dilakukan oleh channel-mu sendiri.</li>
                <li>Pesan dari kamu dan moderator channel-mu tidak pernah ditindak.</li>
                <li>
                  Mau mencoba dulu tanpa menghapus apa pun? Nyalakan <strong className="text-foreground">Mode simulasi</strong> di
                  langkah berikutnya.
                </li>
              </ul>
              <Field orientation="horizontal" className="rounded-2xl border p-4">
                <Checkbox id="bot-confirmed" checked={botConfirmed} onCheckedChange={(checked) => setBotConfirmed(checked === true)} />
                <FieldContent>
                  <FieldLabel htmlFor="bot-confirmed">Saya mengerti JagaLive akan menindak spam atas nama channel saya</FieldLabel>
                  <FieldDescription>Izin bisa dicabut kapan saja lewat Channel & Bot → Putuskan channel.</FieldDescription>
                </FieldContent>
              </Field>
            </CardContent>
          </Card>
        </div>
      );
    }
    if (current === 0) {
      return (
        <div className="flex flex-col gap-6">
          <StepSectionIntro
            title="Pilih channel yang ingin dijaga"
            description="Daftar ini berasal dari akun Google-mu, jadi kepemilikan channel terverifikasi otomatis. Kami hanya membaca channel, tidak pernah mengubahnya."
          />
          <RadioGroup
            value={channelOption ?? ""}
            onValueChange={setChannelOption}
            className="grid gap-3"
            aria-label="Channel YouTube"
          >
            {channels.map((channel) => (
              <label
                key={channel.optionId}
                htmlFor={`channel-${channel.optionId}`}
                className={cn(
                  "flex cursor-pointer items-center gap-4 rounded-2xl border p-4 transition-colors",
                  channelOption === channel.optionId ? "border-primary bg-primary/5" : "hover:bg-muted/40",
                )}
              >
                <RadioGroupItem id={`channel-${channel.optionId}`} value={channel.optionId} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={channel.thumbnail} alt="" referrerPolicy="no-referrer" className="size-12 rounded-full object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{channel.title}</p>
                  <p className="text-muted-foreground truncate text-sm">
                    {channel.handle} · {channel.subscribers}
                  </p>
                </div>
              </label>
            ))}
          </RadioGroup>
        </div>
      );
    }

    if (current === 1) {
      return (
        <div className="flex flex-col gap-6">
          <StepSectionIntro
            title="Tambahkan bot sebagai moderator"
            description="Penghapusan pesan dilakukan oleh akun bot yang kamu tunjuk sendiri. Kamu bisa mencabut aksesnya kapan saja dari YouTube Studio."
          />
          <Card className="rounded-2xl">
            <CardContent className="flex flex-col gap-5 pt-6">
              <ol className="text-muted-foreground list-decimal space-y-2 ps-5 text-sm">
                <li>
                  Buka <strong className="text-foreground">YouTube Studio</strong> lalu masuk ke{" "}
                  <strong className="text-foreground">Pengaturan → Komunitas</strong>.
                </li>
                <li>
                  Pada bagian <strong className="text-foreground">Moderator</strong>, klik{" "}
                  <strong className="text-foreground">Tambahkan</strong> dan masukkan handle bot di bawah ini.
                </li>
                <li>
                  Klik <strong className="text-foreground">Simpan</strong>, lalu kembali ke halaman ini.
                </li>
              </ol>

              <div className="bg-muted/40 flex items-center justify-between gap-3 rounded-xl border px-4 py-3">
                <code className="text-base font-medium">{botHandle}</code>
                <Button type="button" variant="outline" size="sm" onClick={copyHandle}>
                  <Copy />
                  Salin
                </Button>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <ScreenshotPlaceholder caption="YouTube Studio → Pengaturan → Komunitas" />
                <ScreenshotPlaceholder caption={`Ketik ${botHandle} di kolom moderator`} />
                <ScreenshotPlaceholder caption="Daftar moderator setelah bot ditambahkan" />
              </div>

              <a
                href="/docs/tambah-bot-moderator"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary text-sm underline underline-offset-4"
              >
                Buka panduan lengkap bergambar
              </a>

              <Field orientation="horizontal" className="rounded-2xl border p-4">
                <Checkbox
                  id="bot-confirmed"
                  checked={botConfirmed}
                  onCheckedChange={(checked) => setBotConfirmed(checked === true)}
                />
                <FieldContent>
                  <FieldLabel htmlFor="bot-confirmed">Saya sudah menambahkan {botHandle} sebagai moderator</FieldLabel>
                  <FieldDescription>
                    Statusnya diverifikasi otomatis saat live pertama, lewat tes koneksi di langkah berikutnya.
                  </FieldDescription>
                </FieldContent>
              </Field>
            </CardContent>
          </Card>
        </div>
      );
    }

    if (current === 2) {
      return (
        <div className="flex flex-col gap-6">
          <StepSectionIntro
            title="Atur filter moderasi"
            description="Semua ini bisa diubah lagi kapan saja di Pengaturan. Pilihan bawaan sudah cocok untuk sebagian besar channel."
          />
          <Card className="rounded-2xl">
            <CardContent className="pt-6">
              <FieldGroup>
                <Controller
                  control={form.control}
                  name="sensitivity"
                  render={({ field }) => (
                    <Field>
                      <FieldLabel>Sensitivitas</FieldLabel>
                      <RadioGroup value={field.value} onValueChange={field.onChange} className="grid gap-3 md:grid-cols-3">
                        {SENSITIVITIES.map((level) => (
                          <label
                            key={level}
                            htmlFor={`sensitivity-${level}`}
                            className={cn(
                              "flex cursor-pointer flex-col gap-1.5 rounded-2xl border p-4 transition-colors",
                              field.value === level ? "border-primary bg-primary/5" : "hover:bg-muted/40",
                            )}
                          >
                            <span className="flex items-center gap-2">
                              <RadioGroupItem id={`sensitivity-${level}`} value={level} />
                              <span className="font-medium">{SENSITIVITY_COPY[level].label}</span>
                              <span className="text-muted-foreground ms-auto text-xs">
                                ambang {SENSITIVITY_THRESHOLDS[level]}
                              </span>
                            </span>
                            <span className="text-muted-foreground text-xs">{SENSITIVITY_COPY[level].description}</span>
                          </label>
                        ))}
                      </RadioGroup>
                    </Field>
                  )}
                />

                <Controller
                  control={form.control}
                  name="policyPreset"
                  render={({ field }) => (
                    <Field>
                      <FieldLabel>Aksi otomatis (eskalasi per pelanggar dalam satu sesi live)</FieldLabel>
                      <RadioGroup value={field.value} onValueChange={field.onChange} className="grid gap-3 md:grid-cols-3">
                        {POLICY_PRESET_IDS.map((id) => (
                          <label
                            key={id}
                            htmlFor={`policy-${id}`}
                            className={cn(
                              "flex cursor-pointer flex-col gap-1.5 rounded-2xl border p-4 transition-colors",
                              field.value === id ? "border-primary bg-primary/5" : "hover:bg-muted/40",
                            )}
                          >
                            <span className="flex items-center gap-2">
                              <RadioGroupItem id={`policy-${id}`} value={id} />
                              <span className="font-medium">{ACTION_POLICY_PRESETS[id].label}</span>
                            </span>
                            <span className="text-muted-foreground text-xs">{ACTION_POLICY_PRESETS[id].description}</span>
                          </label>
                        ))}
                      </RadioGroup>
                    </Field>
                  )}
                />

                <div className="grid gap-3 md:grid-cols-2">
                  {(
                    [
                      {
                        name: "blockSuspiciousDomains",
                        title: "Blokir domain mencurigakan",
                        description: "Pemendek tautan dan situs judol yang dikenal.",
                      },
                      {
                        name: "blockAllLinks",
                        title: "Blokir semua tautan",
                        description: "Pilih ini bila chat-mu tidak pernah butuh tautan.",
                      },
                    ] as const
                  ).map((item) => (
                    <Controller
                      key={item.name}
                      control={form.control}
                      name={item.name}
                      render={({ field }) => (
                        <Field orientation="horizontal" className="rounded-2xl border p-4">
                          <Switch id={item.name} checked={field.value} onCheckedChange={field.onChange} />
                          <FieldContent>
                            <FieldLabel htmlFor={item.name}>{item.title}</FieldLabel>
                            <FieldDescription>{item.description}</FieldDescription>
                          </FieldContent>
                        </Field>
                      )}
                    />
                  ))}
                </div>

                <Controller
                  control={form.control}
                  name="simulationMode"
                  render={({ field }) => (
                    <Field orientation="horizontal" className="rounded-2xl border p-4">
                      <Switch id="simulationMode" checked={field.value} onCheckedChange={field.onChange} />
                      <FieldContent>
                        <FieldLabel htmlFor="simulationMode">Mode simulasi (hanya catat)</FieldLabel>
                        <FieldDescription>
                          JagaLive mencatat apa yang akan dihapus tanpa menghapus apa pun. Cocok untuk mencoba filter.
                        </FieldDescription>
                      </FieldContent>
                    </Field>
                  )}
                />

                <FieldGroup className="md:grid md:grid-cols-2 md:gap-4">
                  <Controller
                    control={form.control}
                    name="blacklist"
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor="blacklist">Kata yang selalu dihapus (opsional)</FieldLabel>
                        <Textarea
                          {...field}
                          id="blacklist"
                          rows={4}
                          aria-invalid={fieldState.invalid}
                          placeholder={"kodepromo99\ntopupmurah"}
                        />
                        <FieldDescription>Satu kata/frasa per baris atau pisahkan dengan koma.</FieldDescription>
                        <FieldError errors={[fieldState.error]} />
                      </Field>
                    )}
                  />
                  <Controller
                    control={form.control}
                    name="whitelist"
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor="whitelist">Kata yang dikecualikan (opsional)</FieldLabel>
                        <Textarea
                          {...field}
                          id="whitelist"
                          rows={4}
                          aria-invalid={fieldState.invalid}
                          placeholder={"slot inventory\nzeus build"}
                        />
                        <FieldDescription>Contoh: istilah game yang mirip kata judol.</FieldDescription>
                        <FieldError errors={[fieldState.error]} />
                      </Field>
                    )}
                  />
                </FieldGroup>
              </FieldGroup>
            </CardContent>
          </Card>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-6">
        <StepSectionIntro
          title="Tes koneksi"
          description={
            youtube
              ? "Memeriksa langsung ke YouTube: izin masih berlaku, channel bisa diakses, izin moderasi diberikan, dan fitur live sudah aktif."
              : "Saat live pertama, bot mengirim satu pesan “🛡️ JagaLive aktif” dan memverifikasi statusnya sebagai moderator. Di versi demo ini tesnya disimulasikan."
          }
        />
        <Card className="rounded-2xl">
          <CardContent className="flex flex-col gap-5 pt-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                Status channel
                <Badge variant={connected ? "default" : "secondary"}>{connected ? "Terhubung" : "Menunggu moderator"}</Badge>
              </div>
              <Button type="button" variant={connected ? "outline" : "default"} onClick={handleTest} disabled={pending}>
                {pending ? <Loader2 className="animate-spin" /> : <PlugZap />}
                {connected ? "Tes ulang" : "Jalankan tes koneksi"}
              </Button>
            </div>

            {checks.length > 0 ? (
              <ul className="space-y-2" aria-live="polite">
                {checks.map((check) => (
                  <li key={check.label} className="flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm" data-testid="connection-check" data-passed={check.passed}>
                    {check.passed ? (
                      <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-500" aria-hidden="true" />
                    ) : (
                      <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-500" aria-hidden="true" />
                    )}
                    <span className="flex flex-col gap-0.5">
                      {check.label}
                      {check.hint ? <span className="text-muted-foreground text-xs">{check.hint}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            ) : connected ? (
              <p className="text-muted-foreground text-sm">Channel sudah terhubung. Kamu bisa langsung membuka dashboard.</p>
            ) : (
              <p className="text-muted-foreground text-sm">Tekan tombol di atas untuk menjalankan tes.</p>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  const isLast = current === STEPS.length - 1;
  const nextDisabled = pending || (isLast && !connected);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="shrink-0 border-b px-4 py-5 sm:px-6 md:px-8">
        <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight">Siapkan JagaLive</h1>
          <p className="text-muted-foreground max-w-3xl text-sm">
            Empat langkah singkat sebelum live pertamamu dijaga. Kamu bisa menutup halaman ini kapan saja dan
            melanjutkannya nanti.
          </p>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col xl:flex-row">
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="border-b px-4 py-3 sm:px-6 md:px-8 xl:hidden">
            <div className="mx-auto w-full max-w-4xl">
              <MobileProgress steps={STEPS} current={current} progress={progress} />
            </div>
          </div>

          <ScrollArea className="min-h-0 flex-1">
            <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6 sm:px-6 md:px-8">
              {/* Pesan setelah kembali dari halaman izin Google (banner, bukan toast: toast saat halaman baru dimuat bisa hilang). */}
              {notice ? (
                <p
                  role={notice.tone === "error" ? "alert" : "status"}
                  data-testid="onboarding-notice"
                  className={cn(
                    "rounded-xl border px-4 py-3 text-sm",
                    notice.tone === "error" ? "border-destructive/40 bg-destructive/10" : "border-emerald-500/40 bg-emerald-500/10",
                  )}
                >
                  {notice.text}
                </p>
              ) : null}
              {renderStepContent()}
            </div>
          </ScrollArea>

          <footer className="bg-background shrink-0 border-t">
            <div className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 md:px-8">
              <div className="flex items-center gap-3 text-sm">
                <Badge variant="secondary">{STEPS[current]?.stepLabel}</Badge>
                <span className="text-muted-foreground">{STEPS[current]?.label}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCurrent((value) => Math.max(value - 1, 0))}
                  disabled={current === 0 || pending}
                >
                  Sebelumnya
                </Button>
                <Button type="button" onClick={handleNext} disabled={nextDisabled}>
                  {pending && !isLast ? <Loader2 className="animate-spin" /> : null}
                  {isLast ? "Selesai dan buka dashboard" : current === 2 ? "Simpan dan lanjut" : "Lanjut"}
                </Button>
              </div>
            </div>
          </footer>
        </main>

        <aside className="bg-muted/30 hidden shrink-0 flex-col border-l xl:flex xl:w-72">
          <ScrollArea className="min-h-0 flex-1">
            <div className="p-6">
              <StepSidebar
                steps={STEPS}
                current={current}
                maxStep={maxStep}
                connected={connected}
                onStepClick={(index) => setCurrent(index)}
                progress={progress}
              />
            </div>
          </ScrollArea>
        </aside>
      </div>
    </div>
  );
}
