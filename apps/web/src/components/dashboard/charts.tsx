"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

// Grafik mengikuti pola AreaChart pada visitors-card template shadcn-admin (dashboard-10).

const trendConfig = {
  spam: { label: "Spam dihapus", color: "var(--chart-1)" },
  messages: { label: "Pesan diperiksa", color: "var(--chart-2)" },
} satisfies ChartConfig;

export function SpamTrendChart({ data }: { data: { label: string; spam: number; messages: number }[] }) {
  return (
    <ChartContainer className="h-full max-h-[260px] w-full" config={trendConfig}>
      <AreaChart accessibilityLayer data={data} margin={{ left: 12, right: 12 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" minTickGap={24} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <defs>
          <linearGradient id="fillSpam" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-spam)" stopOpacity={0.8} />
            <stop offset="95%" stopColor="var(--color-spam)" stopOpacity={0.1} />
          </linearGradient>
        </defs>
        <Area dataKey="spam" type="monotone" fill="url(#fillSpam)" fillOpacity={0.4} stroke="var(--color-spam)" />
      </AreaChart>
    </ChartContainer>
  );
}

const minuteConfig = {
  detected: { label: "Terdeteksi", color: "var(--chart-2)" },
  removed: { label: "Dihapus", color: "var(--chart-1)" },
} satisfies ChartConfig;

export function SpamPerMinuteChart({ data }: { data: { label: string; detected: number; removed: number }[] }) {
  return (
    <ChartContainer className="h-[260px] w-full" config={minuteConfig}>
      <BarChart accessibilityLayer data={data} margin={{ left: 4, right: 12 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" minTickGap={28} />
        <YAxis tickLine={false} axisLine={false} width={28} allowDecimals={false} domain={[0, (max: number) => max + 1]} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <Bar dataKey="detected" fill="var(--color-detected)" radius={[3, 3, 0, 0]} />
        <Bar dataKey="removed" fill="var(--color-removed)" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}

// Warna semantik per tindakan (selaras dengan lencana di tabel log), bukan token --chart-N yang pada tema bawaan
// semuanya biru dan sulit dibedakan: hapus = biru, timeout = oranye, ban = merah, ditandai = kuning.
const actionsConfig = {
  DELETE: { label: "Dihapus", color: "var(--chart-1)" },
  TIMEOUT: { label: "Timeout", color: "oklch(0.72 0.17 55)" },
  BAN: { label: "Ban", color: "var(--destructive)" },
  FLAG: { label: "Ditandai", color: "oklch(0.83 0.15 90)" },
} satisfies ChartConfig;

/** Deteksi per hari, ditumpuk menurut tindakan. Celah 2px antar-segmen mengikuti warna kartu. */
export function ActionsPerDayChart({ data }: { data: { label: string; DELETE: number; TIMEOUT: number; BAN: number; FLAG: number }[] }) {
  return (
    <ChartContainer className="h-[280px] w-full" config={actionsConfig}>
      <BarChart accessibilityLayer data={data} margin={{ left: 4, right: 12 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" minTickGap={28} />
        <YAxis tickLine={false} axisLine={false} width={28} allowDecimals={false} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        {(["DELETE", "TIMEOUT", "BAN", "FLAG"] as const).map((key, index) => (
          <Bar key={key} dataKey={key} stackId="a" fill={`var(--color-${key})`} stroke="var(--card)" strokeWidth={2} radius={index === 3 ? [3, 3, 0, 0] : 0} />
        ))}
      </BarChart>
    </ChartContainer>
  );
}

const hoursConfig = { count: { label: "Deteksi", color: "var(--chart-1)" } } satisfies ChartConfig;

/** Deteksi menurut jam (WIB): menunjukkan jam rawan serangan. Satu seri, jadi tanpa legenda. */
export function HoursChart({ data }: { data: { label: string; count: number }[] }) {
  return (
    <ChartContainer className="h-[240px] w-full" config={hoursConfig}>
      <BarChart accessibilityLayer data={data} margin={{ left: 4, right: 12 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} interval={2} />
        <YAxis tickLine={false} axisLine={false} width={28} allowDecimals={false} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <Bar dataKey="count" fill="var(--color-count)" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}