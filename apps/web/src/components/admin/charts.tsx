"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";

const revenueConfig = { revenue: { label: "Pendapatan (Rp)", color: "var(--chart-1)" } } satisfies ChartConfig;

const compactRupiah = (value: number) =>
  value >= 1_000_000 ? `${(value / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt` : `${Math.round(value / 1000)} rb`;

export function RevenueChart({ data }: { data: { label: string; revenue: number }[] }) {
  return (
    <ChartContainer className="h-[260px] w-full" config={revenueConfig}>
      <BarChart accessibilityLayer data={data} margin={{ left: 4, right: 12 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={compactRupiah} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent formatter={(value) => `Rp ${Number(value).toLocaleString("id-ID")}`} />} />
        <Bar dataKey="revenue" fill="var(--color-revenue)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}

const trafficConfig = {
  requests: { label: "Permintaan/mnt", color: "var(--chart-1)" },
  latency: { label: "Latensi (ms)", color: "var(--chart-2)" },
} satisfies ChartConfig;

/** Grafik sistem (data dummy): permintaan per menit selama 24 jam terakhir. */
export function TrafficChart({ data }: { data: { label: string; requests: number; latency: number }[] }) {
  return (
    <ChartContainer className="h-[240px] w-full" config={trafficConfig}>
      <AreaChart accessibilityLayer data={data} margin={{ left: 12, right: 12 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" minTickGap={32} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <defs>
          <linearGradient id="fillRequests" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-requests)" stopOpacity={0.8} />
            <stop offset="95%" stopColor="var(--color-requests)" stopOpacity={0.1} />
          </linearGradient>
        </defs>
        <Area dataKey="requests" type="monotone" fill="url(#fillRequests)" fillOpacity={0.4} stroke="var(--color-requests)" />
      </AreaChart>
    </ChartContainer>
  );
}
