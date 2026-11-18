"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ACTION_POLICY_PRESETS, POLICY_PRESET_IDS, SENSITIVITIES, SENSITIVITY_THRESHOLDS } from "@jagalive/shared";
import { Plus, ShieldCheck, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  addChannelWord,
  addWhitelistedUser,
  removeChannelWord,
  removeWhitelistedUser,
  saveModerationSettings,
  testBrandMessage,
  type BrandTestResult,
} from "@/lib/dashboard/actions";
import {
  MAX_WORDS_PER_LIST,
  settingsFormSchema,
  whitelistedUserSchema,
  type SettingsFormValues,
  type WhitelistedUserValues,
} from "@/lib/dashboard/schemas";
import { SENSITIVITY_COPY } from "@/lib/onboarding";
import { cn } from "@/lib/utils";

// ───────────────────────────── Filter & eskalasi ─────────────────────────────

export function SettingsForm({ defaultValues }: { defaultValues: SettingsFormValues }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const form = useForm<SettingsFormValues>({ resolver: zodResolver(settingsFormSchema), defaultValues });
  const brandOn = useWatch({ control: form.control, name: "brandProtection" });
  const policyIds = defaultValues.policyPreset === "kustom" ? ([...POLICY_PRESET_IDS, "kustom"] as const) : POLICY_PRESET_IDS;

  function onSubmit(values: SettingsFormValues) {
    startTransition(async () => {
      const result = await saveModerationSettings(values);
      if (result.ok) {
        toast.success("Pengaturan moderasi disimpan. Berlaku mulai sesi live berikutnya.");
        form.reset(values);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Sensitivitas & aksi otomatis</CardTitle>
          <CardDescription>Atur seberapa ketat JagaLive menjaring spam dan apa yang dilakukan terhadap pelanggar.</CardDescription>
        </CardHeader>
        <CardContent>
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
                          <span className="text-muted-foreground ms-auto text-xs">ambang {SENSITIVITY_THRESHOLDS[level]}</span>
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
                  <RadioGroup value={field.value} onValueChange={field.onChange} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {policyIds.map((id) => (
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
                          <span className="font-medium">{id === "kustom" ? "Kustom" : ACTION_POLICY_PRESETS[id].label}</span>
                        </span>
                        <span className="text-muted-foreground text-xs">
                          {id === "kustom" ? "Kebijakan khusus yang sudah tersimpan dipertahankan." : ACTION_POLICY_PRESETS[id].description}
                        </span>
                      </label>
                    ))}
                  </RadioGroup>
                </Field>
              )}
            />

            <div className="grid gap-3 md:grid-cols-2">
              {(
                [
                  { name: "blockSuspiciousDomains", title: "Blokir domain mencurigakan", description: "Pemendek tautan dan situs judol yang dikenal." },
                  { name: "blockAllLinks", title: "Blokir semua tautan", description: "Pilih ini bila chat-mu tidak pernah butuh tautan." },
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
                      JagaLive mencatat apa yang akan dihapus tanpa menghapus apa pun. Cocok untuk mencoba filter baru.
                    </FieldDescription>
                  </FieldContent>
                </Field>
              )}
            />

            <div className="grid gap-3 md:grid-cols-3" data-testid="detection-settings">
              {(
                [
                  {
                    name: "checkAuthorNames",
                    title: "Periksa nama akun",
                    description: 'Akun bernama promosi judol (mis. "DEWA MAXWIN") ditindak walau isi pesannya tampak biasa.',
                  },
                  {
                    name: "floodProtection",
                    title: "Perlindungan banjir",
                    description: "Teks yang sama dari banyak akun dalam waktu singkat dianggap serangan bot.",
                  },
                  {
                    name: "emergencyMode",
                    title: "Mode Darurat",
                    description: "Saat spam melonjak, sensitivitas otomatis naik ke Ketat selama serangan, lalu kembali normal.",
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

            <div className="flex flex-col gap-3 rounded-2xl border p-4" data-testid="brand-settings">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4" aria-hidden="true" />
                <h3 className="text-sm font-semibold">Perlindungan merek (anti black campaign)</h3>
              </div>
              <Controller
                control={form.control}
                name="brandProtection"
                render={({ field }) => (
                  <Field orientation="horizontal">
                    <Switch id="brandProtection" checked={field.value} onCheckedChange={field.onChange} />
                    <FieldContent>
                      <FieldLabel htmlFor="brandProtection">Lindungi nama produk saya di live chat</FieldLabel>
                      <FieldDescription>
                        Pesan yang menyebut produkmu bersama hinaan atau perbandingan dengan produk lain ikut dihapus. Pujian,
                        pertanyaan, dan pesan netral tidak disentuh. Isi nama produk di kartu &quot;Nama produk yang dilindungi&quot; di bawah.
                      </FieldDescription>
                    </FieldContent>
                  </Field>
                )}
              />
              <div className="grid gap-3 md:grid-cols-2">
                {(
                  [
                    { name: "brandBlockDisparage", title: "Hapus hinaan", description: 'Mis. "jelek banget", "penipu", "jangan beli".' },
                    { name: "brandBlockComparison", title: "Hapus perbandingan", description: 'Mis. "mending merk lain", "kalah sama...", "vs".' },
                  ] as const
                ).map((item) => (
                  <Controller
                    key={item.name}
                    control={form.control}
                    name={item.name}
                    render={({ field }) => (
                      <Field orientation="horizontal" className="rounded-xl border p-3" data-disabled={!brandOn}>
                        <Switch id={item.name} checked={field.value} disabled={!brandOn} onCheckedChange={field.onChange} />
                        <FieldContent>
                          <FieldLabel htmlFor={item.name}>{item.title}</FieldLabel>
                          <FieldDescription>{item.description}</FieldDescription>
                        </FieldContent>
                      </Field>
                    )}
                  />
                ))}
              </div>
            </div>
          </FieldGroup>
        </CardContent>
        <CardFooter className="justify-end gap-2">
          <Button type="button" variant="outline" disabled={!form.formState.isDirty || pending} onClick={() => form.reset(defaultValues)}>
            Batalkan perubahan
          </Button>
          <Button type="submit" disabled={!form.formState.isDirty || pending}>
            {pending ? "Menyimpan..." : "Simpan perubahan"}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}

// ───────────────────────────── Daftar kata ─────────────────────────────

interface WordItem {
  id: string;
  word: string;
}

function WordListCard({
  type,
  title,
  description,
  placeholder,
  items,
}: {
  type: "BLACKLIST" | "WHITELIST" | "BRAND";
  title: string;
  description: string;
  placeholder: string;
  items: WordItem[];
}) {
  const router = useRouter();
  const [value, setValue] = React.useState("");
  const [pending, startTransition] = React.useTransition();
  const inputId = `word-${type.toLowerCase()}`;

  function add(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await addChannelWord(type, value);
      if (result.ok) {
        setValue("");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  function remove(id: string) {
    startTransition(async () => {
      const result = await removeChannelWord(id);
      if (result.ok) router.refresh();
      else toast.error(result.error);
    });
  }

  return (
    <Card className="h-full" data-testid={`wordlist-${type.toLowerCase()}`}>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={add} className="flex gap-2">
          <Input
            id={inputId}
            aria-label={`Tambah ke ${title}`}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={placeholder}
            maxLength={40}
          />
          <Button type="submit" disabled={pending || value.trim().length < 2}>
            <Plus />
            Tambah
          </Button>
        </form>
        {items.length === 0 ? (
          <p className="text-muted-foreground text-sm">Belum ada kata.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {items.map((item) => (
              <li key={item.id}>
                <Badge variant="secondary" className="gap-1 py-1 pr-1 pl-2.5 text-sm font-normal">
                  {item.word}
                  <button
                    type="button"
                    onClick={() => remove(item.id)}
                    disabled={pending}
                    className="hover:bg-foreground/10 rounded-full p-0.5"
                    aria-label={`Hapus ${item.word}`}
                  >
                    <X className="size-3.5" />
                  </button>
                </Badge>
              </li>
            ))}
          </ul>
        )}
        <p className="text-muted-foreground text-xs">
          {items.length} / {MAX_WORDS_PER_LIST} kata
        </p>
      </CardContent>
    </Card>
  );
}

export function WordLists({ blacklist, whitelist }: { blacklist: WordItem[]; whitelist: WordItem[] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <WordListCard
        type="BLACKLIST"
        title="Kata yang selalu dihapus"
        description="Pesan yang memuat kata atau frasa ini selalu dianggap spam."
        placeholder="mis. kodepromo99"
        items={blacklist}
      />
      <WordListCard
        type="WHITELIST"
        title="Kata yang dikecualikan"
        description="Istilah yang aman walau mirip kata judol, seperti istilah game."
        placeholder="mis. slot inventory"
        items={whitelist}
      />
    </div>
  );
}

// ───────────────────────────── Perlindungan merek ─────────────────────────────

const BRAND_EXAMPLES = ["{merek} jelek banget, jangan beli!", "mending merk lain daripada {merek}", "{merek} keren, awet banget kak", "{merek} gak jelek kok"];

function BrandTester({ ready, sampleTerm }: { ready: boolean; sampleTerm: string }) {
  const [message, setMessage] = React.useState("");
  const [result, setResult] = React.useState<BrandTestResult | null>(null);
  const [pending, startTransition] = React.useTransition();

  function run(text = message) {
    startTransition(async () => {
      const response = await testBrandMessage(text);
      if (response.ok) setResult(response.result);
      else {
        setResult(null);
        toast.error(response.error);
      }
    });
  }

  return (
    <Card className="h-full" data-testid="brand-tester">
      <CardHeader>
        <CardTitle className="text-base">Coba pesan</CardTitle>
        <CardDescription>
          Lihat apakah sebuah pesan akan dihapus, memakai pengaturan yang sudah disimpan.
          {ready ? "" : " Aktifkan perlindungan merek, isi nama produk, dan simpan dulu."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run();
          }}
          className="flex gap-2"
        >
          <Input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Ketik pesan chat..." aria-label="Pesan uji merek" maxLength={500} />
          <Button type="submit" disabled={pending || !ready || message.trim().length === 0}>
            Uji
          </Button>
        </form>
        <div className="flex flex-wrap gap-2">
          {BRAND_EXAMPLES.map((template) => {
            const text = template.replace("{merek}", sampleTerm);
            return (
              <Button
                key={template}
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                disabled={!ready || pending}
                onClick={() => {
                  setMessage(text);
                  run(text);
                }}
              >
                {text}
              </Button>
            );
          })}
        </div>
        {result ? (
          <div className="rounded-xl border p-3 text-sm" role="status" data-testid="brand-test-result">
            {result.removed ? (
              <>
                <Badge className="bg-destructive/15 text-destructive">Akan dihapus</Badge>
                <p className="text-muted-foreground mt-2 text-xs">{result.reason}</p>
              </>
            ) : (
              <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">Aman, tidak dihapus</Badge>
            )}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function BrandSection({ terms, enabled }: { terms: WordItem[]; enabled: boolean }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <WordListCard
        type="BRAND"
        title="Nama produk yang dilindungi"
        description="Nama produk, merek, atau channel-mu. Variasi penulisan (huruf besar, spasi, angka pengganti huruf) ikut dikenali."
        placeholder="mis. RakaGear"
        items={terms}
      />
      <BrandTester ready={enabled && terms.length > 0} sampleTerm={terms[0]?.word ?? "ProdukKu"} />
    </div>
  );
}

// ───────────────────────────── Pengguna dikecualikan ─────────────────────────────

interface WhitelistedUserItem {
  id: string;
  displayName: string;
  youtubeUserId: string;
}

export function WhitelistedUsers({ users }: { users: WhitelistedUserItem[] }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const form = useForm<WhitelistedUserValues>({
    resolver: zodResolver(whitelistedUserSchema),
    defaultValues: { displayName: "", youtubeUserId: "" },
  });

  function onSubmit(values: WhitelistedUserValues) {
    startTransition(async () => {
      const result = await addWhitelistedUser(values);
      if (result.ok) {
        form.reset();
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  function remove(id: string) {
    startTransition(async () => {
      const result = await removeWhitelistedUser(id);
      if (result.ok) router.refresh();
      else toast.error(result.error);
    });
  }

  return (
    <Card data-testid="whitelisted-users">
      <CardHeader>
        <CardTitle className="text-base">Pengguna dikecualikan</CardTitle>
        <CardDescription>Moderator, member setia, atau temanmu. Pesan mereka tidak pernah ditindak.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
          <Controller
            control={form.control}
            name="displayName"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <Input {...field} aria-label="Nama tampilan" aria-invalid={fieldState.invalid} placeholder="Nama tampilan" />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <Controller
            control={form.control}
            name="youtubeUserId"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <Input {...field} aria-label="ID pengguna YouTube" aria-invalid={fieldState.invalid} placeholder="ID pengguna YouTube" />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <Button type="submit" disabled={pending}>
            <Plus />
            Tambah
          </Button>
        </form>

        {users.length === 0 ? (
          <p className="text-muted-foreground text-sm">Belum ada pengguna yang dikecualikan.</p>
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama</TableHead>
                  <TableHead>ID pengguna</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium">{u.displayName}</TableCell>
                    <TableCell className="font-mono text-xs">{u.youtubeUserId}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" className="size-8" disabled={pending} onClick={() => remove(u.id)}>
                        <Trash2 />
                        <span className="sr-only">Hapus {u.displayName}</span>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
