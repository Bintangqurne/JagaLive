"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { ColumnDef } from "@tanstack/react-table";
import { MoreHorizontal, Pencil, Plus, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableFacetedFilter } from "@/components/data-table/faceted-filter";
import { DataTableViewOptions } from "@/components/data-table/view-options";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { createRule, deleteRule, setRuleActive, updateRule } from "@/lib/admin/actions";
import type { AdminRuleRow } from "@/lib/admin/queries";
import { ruleFormSchema, type RuleFormValues } from "@/lib/admin/schemas";
import { formatDate } from "@/lib/dashboard/format";

const TYPE_LABEL = { KEYWORD: "Kata kunci", REGEX: "Regex", DOMAIN: "Domain" } as const;
const EFFECT_LABEL = { BLOCK: "Blokir", ALLOW: "Kecualikan" } as const;
const TYPE_OPTIONS = Object.entries(TYPE_LABEL).map(([value, label]) => ({ value, label }));
const EFFECT_OPTIONS = Object.entries(EFFECT_LABEL).map(([value, label]) => ({ value, label }));
const ACTIVE_OPTIONS = [
  { value: "true", label: "Aktif" },
  { value: "false", label: "Nonaktif" },
];

const PATTERN_HINT: Record<RuleFormValues["type"], string> = {
  KEYWORD: "Kata atau frasa, mis. gacor. Huruf besar, spasi, simbol, dan leetspeak (g4c0r) dinormalisasi otomatis.",
  REGEX: "Ekspresi reguler pada teks yang sudah dinormalisasi, mis. wd\\s*(cepat|lancar).",
  DOMAIN: "Domain tanpa skema atau path, mis. bit.ly.",
};

const EMPTY: RuleFormValues = { pattern: "", type: "KEYWORD", effect: "BLOCK", weight: 0.7, note: "", isActive: true };

function RuleDialog({ rule, open, onOpenChange }: { rule: AdminRuleRow | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const form = useForm<RuleFormValues>({ resolver: zodResolver(ruleFormSchema), defaultValues: EMPTY });

  React.useEffect(() => {
    if (open) {
      form.reset(rule ? { pattern: rule.pattern, type: rule.type, effect: rule.effect, weight: rule.weight, note: rule.note ?? "", isActive: rule.isActive } : EMPTY);
    }
  }, [open, rule, form]);

  function onSubmit(values: RuleFormValues) {
    startTransition(async () => {
      const result = rule ? await updateRule(rule.id, values) : await createRule(values);
      if (result.ok) {
        toast.success(rule ? "Aturan diperbarui." : "Aturan ditambahkan.");
        onOpenChange(false);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  const type = useWatch({ control: form.control, name: "type" });

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{rule ? "Ubah aturan" : "Tambah aturan"}</DialogTitle>
          <DialogDescription>Aturan aktif dipakai mesin deteksi di semua channel (cache sampai 30 detik).</DialogDescription>
        </DialogHeader>
        <form id="rule-form" onSubmit={form.handleSubmit(onSubmit)}>
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <Controller
                control={form.control}
                name="type"
                render={({ field }) => (
                  <Field>
                    <FieldLabel>Jenis</FieldLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger aria-label="Jenis aturan">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TYPE_OPTIONS.map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              />
              <Controller
                control={form.control}
                name="effect"
                render={({ field }) => (
                  <Field>
                    <FieldLabel>Efek</FieldLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger aria-label="Efek aturan">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {EFFECT_OPTIONS.map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              />
            </div>
            <Controller
              control={form.control}
              name="pattern"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="rule-pattern">Pola</FieldLabel>
                  <Input {...field} id="rule-pattern" className="font-mono" aria-invalid={fieldState.invalid} />
                  <FieldDescription>{PATTERN_HINT[type]}</FieldDescription>
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <Field data-invalid={!!form.formState.errors.weight}>
              <FieldLabel htmlFor="rule-weight">Bobot (0,05 – 1)</FieldLabel>
              <Input
                id="rule-weight"
                type="number"
                step="0.05"
                inputMode="decimal"
                {...form.register("weight", { setValueAs: (v: string) => (v === "" ? NaN : Number(v)) })}
              />
              <FieldDescription>Kata ambigu sebaiknya ringan (0,3–0,5); spam yang jelas 0,9 ke atas.</FieldDescription>
              <FieldError errors={[form.formState.errors.weight]} />
            </Field>
            <Controller
              control={form.control}
              name="note"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="rule-note">Catatan (opsional)</FieldLabel>
                  <Input {...field} id="rule-note" aria-invalid={fieldState.invalid} />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <Field orientation="horizontal" className="rounded-xl border p-3">
                  <Switch id="rule-active" checked={field.value} onCheckedChange={field.onChange} />
                  <FieldContent>
                    <FieldLabel htmlFor="rule-active">Aktif</FieldLabel>
                  </FieldContent>
                </Field>
              )}
            />
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Batal
          </Button>
          <Button type="submit" form="rule-form" disabled={pending} data-testid="rule-save">
            {pending ? "Menyimpan..." : "Simpan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RulesPanel({ rules }: { rules: AdminRuleRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = React.useState<AdminRuleRow | null>(null);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState<AdminRuleRow | null>(null);
  const [pending, startTransition] = React.useTransition();

  function toggle(rule: AdminRuleRow, active: boolean) {
    startTransition(async () => {
      const result = await setRuleActive(rule.id, active);
      if (result.ok) router.refresh();
      else toast.error(result.error);
    });
  }

  function remove() {
    if (!deleting) return;
    startTransition(async () => {
      const result = await deleteRule(deleting.id);
      setDeleting(null);
      if (result.ok) {
        toast.success("Aturan dihapus.");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  const columns = React.useMemo<ColumnDef<AdminRuleRow>[]>(
    () => [
      {
        accessorKey: "pattern",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Pola" />,
        cell: ({ row }) => (
          <div className="max-w-[300px]">
            <div className="truncate font-mono text-xs" title={row.original.pattern}>
              {row.original.pattern}
            </div>
            {row.original.note ? <div className="text-muted-foreground truncate text-xs">{row.original.note}</div> : null}
          </div>
        ),
        filterFn: (row, _id, value: string) => row.original.pattern.toLowerCase().includes(value.toLowerCase()) || (row.original.note ?? "").toLowerCase().includes(value.toLowerCase()),
        enableHiding: false,
      },
      {
        accessorKey: "type",
        header: "Jenis",
        cell: ({ row }) => <Badge variant="outline">{TYPE_LABEL[row.original.type]}</Badge>,
        filterFn: (row, id, value: string[]) => value.includes(row.getValue(id)),
        enableSorting: false,
      },
      {
        accessorKey: "effect",
        header: "Efek",
        cell: ({ row }) =>
          row.original.effect === "ALLOW" ? <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">Kecualikan</Badge> : <Badge variant="secondary">Blokir</Badge>,
        filterFn: (row, id, value: string[]) => value.includes(row.getValue(id)),
        enableSorting: false,
      },
      {
        accessorKey: "weight",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Bobot" />,
        cell: ({ row }) => <span className="tabular-nums">{row.original.weight.toFixed(2)}</span>,
      },
      {
        accessorKey: "createdAt",
        header: ({ column }) => <DataTableColumnHeader column={column} title="Dibuat" />,
        cell: ({ row }) => <span className="whitespace-nowrap">{formatDate(row.original.createdAt)}</span>,
        sortingFn: (a, b) => a.original.createdAt.localeCompare(b.original.createdAt),
      },
      {
        id: "isActive",
        accessorFn: (r) => String(r.isActive),
        header: "Aktif",
        cell: ({ row }) => (
          <Switch checked={row.original.isActive} disabled={pending} onCheckedChange={(on) => toggle(row.original, on)} aria-label={`Aktifkan aturan ${row.original.pattern}`} />
        ),
        filterFn: (row, id, value: string[]) => value.includes(row.getValue(id)),
        enableSorting: false,
        enableHiding: false,
      },
      {
        id: "actions",
        cell: ({ row }) => (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8" data-testid="rule-actions">
                <MoreHorizontal />
                <span className="sr-only">Buka menu aksi</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => {
                  setEditing(row.original);
                  setDialogOpen(true);
                }}
              >
                <Pencil />
                Ubah
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => setDeleting(row.original)}>
                <Trash2 />
                Hapus
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `toggle` hanya memakai setter dan router yang stabil
    [pending],
  );

  return (
    <>
      <DataTable
        columns={columns}
        data={rules}
        getRowId={(r) => r.id}
        initialSorting={[{ id: "createdAt", desc: true }]}
        emptyText="Belum ada aturan."
        toolbar={(table) => {
          const filtered = table.getState().columnFilters.length > 0;
          return (
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-1 flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <Input
                  placeholder="Cari pola atau catatan..."
                  aria-label="Cari aturan"
                  value={(table.getColumn("pattern")?.getFilterValue() as string) ?? ""}
                  onChange={(e) => table.getColumn("pattern")?.setFilterValue(e.target.value)}
                  className="h-8 w-full sm:w-[240px]"
                />
                <DataTableFacetedFilter column={table.getColumn("type")} title="Jenis" options={TYPE_OPTIONS} />
                <DataTableFacetedFilter column={table.getColumn("effect")} title="Efek" options={EFFECT_OPTIONS} />
                <DataTableFacetedFilter column={table.getColumn("isActive")} title="Status" options={ACTIVE_OPTIONS} />
                {filtered ? (
                  <Button variant="ghost" onClick={() => table.resetColumnFilters()} className="h-8 px-2 lg:px-3">
                    Atur ulang
                    <X className="ml-2 h-4 w-4" />
                  </Button>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  className="h-8"
                  data-testid="rule-add"
                  onClick={() => {
                    setEditing(null);
                    setDialogOpen(true);
                  }}
                >
                  <Plus />
                  Tambah aturan
                </Button>
                <DataTableViewOptions table={table} labels={{ type: "Jenis", effect: "Efek", weight: "Bobot", createdAt: "Dibuat" }} />
              </div>
            </div>
          );
        }}
      />
      <RuleDialog rule={editing} open={dialogOpen} onOpenChange={setDialogOpen} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Hapus aturan?"
        desc={deleting ? `Aturan "${deleting.pattern}" dihapus permanen. Untuk menghentikan sementara, nonaktifkan saja.` : ""}
        confirmText="Hapus"
        destructive
        isLoading={pending}
        handleConfirm={remove}
      />
    </>
  );
}

