"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { formatRupiah } from "@jagalive/shared";
import { Check, MoreHorizontal, Pencil, Plus, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createPlan, deletePlan, updatePlan } from "@/lib/admin/actions";
import type { AdminPlanRow } from "@/lib/admin/queries";
import { planFormSchema, type PlanFormValues } from "@/lib/admin/schemas";

const EMPTY: PlanFormValues = {
  name: "",
  description: "",
  priceMonthly: 0,
  priceYearly: 0,
  liveHoursQuota: 5,
  maxChannels: 1,
  logRetentionDays: 7,
  donationFeePercent: 5,
  aiDetection: false,
  analytics: false,
  sortOrder: 10,
  isActive: true,
};

const toForm = (p: AdminPlanRow): PlanFormValues => ({
  name: p.name,
  description: p.description ?? "",
  priceMonthly: p.priceMonthly,
  priceYearly: p.priceYearly,
  liveHoursQuota: p.liveHoursQuota,
  maxChannels: p.maxChannels,
  logRetentionDays: p.logRetentionDays,
  donationFeePercent: p.donationFeePercent,
  aiDetection: p.aiDetection,
  analytics: p.analytics,
  sortOrder: p.sortOrder,
  isActive: p.isActive,
});

function PlanDialog({ plan, open, onOpenChange }: { plan: AdminPlanRow | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const isFree = plan !== null && plan.priceMonthly === 0;
  const form = useForm<PlanFormValues>({ resolver: zodResolver(planFormSchema), defaultValues: plan ? toForm(plan) : EMPTY });

  React.useEffect(() => {
    if (open) form.reset(plan ? toForm(plan) : EMPTY);
  }, [open, plan, form]);

  function onSubmit(values: PlanFormValues) {
    startTransition(async () => {
      const result = plan ? await updatePlan(plan.id, values) : await createPlan(values);
      if (result.ok) {
        toast.success(plan ? `Paket ${values.name} diperbarui.` : `Paket ${values.name} dibuat.`);
        onOpenChange(false);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  const quota = useWatch({ control: form.control, name: "liveHoursQuota" });
  const number = { setValueAs: (v: string) => (v === "" ? NaN : Number(v)) };

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{plan ? `Ubah paket ${plan.name}` : "Tambah paket"}</DialogTitle>
          <DialogDescription>
            {plan ? "Perubahan harga berlaku untuk pembelian berikutnya; pelanggan aktif tidak ditagih ulang." : "Paket baru langsung muncul di halaman harga bila aktif."}
          </DialogDescription>
        </DialogHeader>
        <form id="plan-form" onSubmit={form.handleSubmit(onSubmit)}>
          <FieldGroup>
            <Controller
              control={form.control}
              name="name"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="plan-name">Nama paket</FieldLabel>
                  <Input {...field} id="plan-name" aria-invalid={fieldState.invalid} />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name="description"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="plan-desc">Deskripsi</FieldLabel>
                  <Input {...field} id="plan-desc" aria-invalid={fieldState.invalid} />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={!!form.formState.errors.priceMonthly}>
                <FieldLabel htmlFor="plan-pm">Harga bulanan (Rp)</FieldLabel>
                <Input id="plan-pm" type="number" inputMode="numeric" disabled={isFree} {...form.register("priceMonthly", number)} />
                <FieldError errors={[form.formState.errors.priceMonthly]} />
              </Field>
              <Field data-invalid={!!form.formState.errors.priceYearly}>
                <FieldLabel htmlFor="plan-py">Harga tahunan (Rp)</FieldLabel>
                <Input id="plan-py" type="number" inputMode="numeric" {...form.register("priceYearly", number)} />
                <FieldError errors={[form.formState.errors.priceYearly]} />
              </Field>
              <Field data-invalid={!!form.formState.errors.maxChannels}>
                <FieldLabel htmlFor="plan-ch">Maks. channel</FieldLabel>
                <Input id="plan-ch" type="number" inputMode="numeric" {...form.register("maxChannels", number)} />
                <FieldError errors={[form.formState.errors.maxChannels]} />
              </Field>
              <Field data-invalid={!!form.formState.errors.logRetentionDays}>
                <FieldLabel htmlFor="plan-ret">Retensi log (hari)</FieldLabel>
                <Input id="plan-ret" type="number" inputMode="numeric" {...form.register("logRetentionDays", number)} />
                <FieldError errors={[form.formState.errors.logRetentionDays]} />
              </Field>
              <Field data-invalid={!!form.formState.errors.donationFeePercent}>
                <FieldLabel htmlFor="plan-fee">Biaya donasi (%)</FieldLabel>
                <Input id="plan-fee" type="number" inputMode="numeric" {...form.register("donationFeePercent", number)} />
                <FieldError errors={[form.formState.errors.donationFeePercent]} />
              </Field>
            </div>

            <Field orientation="horizontal" className="rounded-xl border p-3">
              <Switch id="plan-unlimited" checked={quota === null} onCheckedChange={(on) => form.setValue("liveHoursQuota", on ? null : 10, { shouldDirty: true })} />
              <FieldContent>
                <FieldLabel htmlFor="plan-unlimited">Jam live tanpa batas</FieldLabel>
              </FieldContent>
            </Field>
            {quota !== null ? (
              <Field data-invalid={!!form.formState.errors.liveHoursQuota}>
                <FieldLabel htmlFor="plan-quota">Kuota jam live per periode</FieldLabel>
                <Input id="plan-quota" type="number" inputMode="numeric" {...form.register("liveHoursQuota", number)} />
                <FieldError errors={[form.formState.errors.liveHoursQuota]} />
              </Field>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  { name: "aiDetection", label: "Deteksi AI" },
                  { name: "analytics", label: "Analitik lanjutan" },
                ] as const
              ).map((item) => (
                <Controller
                  key={item.name}
                  control={form.control}
                  name={item.name}
                  render={({ field }) => (
                    <Field orientation="horizontal" className="rounded-xl border p-3">
                      <Switch id={`plan-${item.name}`} checked={field.value} onCheckedChange={field.onChange} />
                      <FieldContent>
                        <FieldLabel htmlFor={`plan-${item.name}`}>{item.label}</FieldLabel>
                      </FieldContent>
                    </Field>
                  )}
                />
              ))}
            </div>

            <Controller
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <Field orientation="horizontal" className="rounded-xl border p-3">
                  <Switch id="plan-active" checked={field.value} disabled={isFree} onCheckedChange={field.onChange} />
                  <FieldContent>
                    <FieldLabel htmlFor="plan-active">Aktif (tampil di halaman harga)</FieldLabel>
                    {isFree ? <FieldDescription>Paket gratis harus tetap aktif sebagai tujuan turun paket.</FieldDescription> : null}
                  </FieldContent>
                </Field>
              )}
            />
            <Field data-invalid={!!form.formState.errors.sortOrder}>
              <FieldLabel htmlFor="plan-sort">Urutan tampil</FieldLabel>
              <Input id="plan-sort" type="number" inputMode="numeric" {...form.register("sortOrder", number)} />
              <FieldError errors={[form.formState.errors.sortOrder]} />
            </Field>
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Batal
          </Button>
          <Button type="submit" form="plan-form" disabled={pending} data-testid="plan-save">
            {pending ? "Menyimpan..." : "Simpan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Flag({ on }: { on: boolean }) {
  return on ? <Check className="size-4 text-emerald-500" aria-label="Ya" /> : <X className="text-muted-foreground size-4" aria-label="Tidak" />;
}

export function PlansManager({ plans }: { plans: AdminPlanRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = React.useState<AdminPlanRow | null>(null);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState<AdminPlanRow | null>(null);
  const [pending, startTransition] = React.useTransition();

  function remove() {
    if (!deleting) return;
    startTransition(async () => {
      const result = await deletePlan(deleting.id);
      setDeleting(null);
      if (result.ok) {
        toast.success(`Paket ${deleting.name} dihapus.`);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
          data-testid="plan-add"
        >
          <Plus />
          Tambah paket
        </Button>
      </div>

      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Paket</TableHead>
                <TableHead className="text-right">Bulanan</TableHead>
                <TableHead className="hidden text-right md:table-cell">Tahunan</TableHead>
                <TableHead className="hidden lg:table-cell">Kuota</TableHead>
                <TableHead className="hidden lg:table-cell">Channel</TableHead>
                <TableHead className="hidden xl:table-cell">AI</TableHead>
                <TableHead className="hidden xl:table-cell">Analitik</TableHead>
                <TableHead className="hidden xl:table-cell">Log</TableHead>
                <TableHead className="hidden xl:table-cell">Donasi</TableHead>
                <TableHead className="text-right">Pelanggan</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody data-testid="plan-rows">
              {plans.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className="font-medium">{p.name}</div>
                    <div className="text-muted-foreground max-w-[220px] truncate text-xs">{p.description}</div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{p.priceMonthly === 0 ? "Gratis" : formatRupiah(p.priceMonthly)}</TableCell>
                  <TableCell className="hidden text-right tabular-nums md:table-cell">{p.priceYearly === 0 ? "—" : formatRupiah(p.priceYearly)}</TableCell>
                  <TableCell className="hidden lg:table-cell">{p.liveHoursQuota === null ? "Tanpa batas" : `${p.liveHoursQuota} jam`}</TableCell>
                  <TableCell className="hidden lg:table-cell">{p.maxChannels}</TableCell>
                  <TableCell className="hidden xl:table-cell">
                    <Flag on={p.aiDetection} />
                  </TableCell>
                  <TableCell className="hidden xl:table-cell">
                    <Flag on={p.analytics} />
                  </TableCell>
                  <TableCell className="hidden xl:table-cell">{p.logRetentionDays} hr</TableCell>
                  <TableCell className="hidden xl:table-cell">{p.donationFeePercent}%</TableCell>
                  <TableCell className="text-right tabular-nums">{p.subscribers}</TableCell>
                  <TableCell>{p.isActive ? <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">Aktif</Badge> : <Badge variant="secondary">Nonaktif</Badge>}</TableCell>
                  <TableCell>
                    <DropdownMenu modal={false}>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-8" data-testid="plan-actions">
                          <MoreHorizontal />
                          <span className="sr-only">Menu aksi paket {p.name}</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => {
                            setEditing(p);
                            setDialogOpen(true);
                          }}
                        >
                          <Pencil />
                          Ubah
                        </DropdownMenuItem>
                        {p.priceMonthly > 0 ? (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem variant="destructive" onClick={() => setDeleting(p)}>
                              <Trash2 />
                              Hapus
                            </DropdownMenuItem>
                          </>
                        ) : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <PlanDialog plan={editing} open={dialogOpen} onOpenChange={setDialogOpen} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Hapus paket ${deleting?.name ?? ""}?`}
        desc="Paket yang masih punya pelanggan atau riwayat transaksi tidak bisa dihapus (nonaktifkan saja)."
        confirmText="Hapus"
        destructive
        isLoading={pending}
        handleConfirm={remove}
      />
    </div>
  );
}

