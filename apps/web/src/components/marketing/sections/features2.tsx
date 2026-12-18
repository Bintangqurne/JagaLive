'use client';

import {
  Activity,
  Brain,
  ChartBar,
  ChartPie,
  GitBranch,
  Zap,
} from 'lucide-react';
import { useInView } from 'motion/react';
import Link from 'next/link';
import { useRef } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from 'recharts';

import { NumberTicker } from '@/components/marketing/magicui/number-ticker';
import { Button } from '@/components/marketing/ui/button';
import { HudPanel, SectionTag } from '@/components/marketing/cyber';
import { ChartContainer, ChartTooltip } from '@/components/ui/chart';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

// Contoh data demo: chat wajar vs spam judol per 5 menit pada satu sesi live,
// termasuk "serangan" bot mendadak di sekitar menit ke-35 sampai 45.
const MAIN_CHART_DATA = [
  { menit: '00', normal: 62, spam: 4 },
  { menit: '05', normal: 70, spam: 6 },
  { menit: '10', normal: 66, spam: 5 },
  { menit: '15', normal: 74, spam: 9 },
  { menit: '20', normal: 68, spam: 7 },
  { menit: '25', normal: 76, spam: 8 },
  { menit: '30', normal: 80, spam: 12 },
  { menit: '35', normal: 78, spam: 118 },
  { menit: '40', normal: 82, spam: 176 },
  { menit: '45', normal: 90, spam: 64 },
  { menit: '50', normal: 88, spam: 14 },
  { menit: '55', normal: 94, spam: 9 },
];

const SMALL_CHART_DATA = [
  { day: 1, dihapus: 20 },
  { day: 2, dihapus: 31 },
  { day: 3, dihapus: 36 },
  { day: 4, dihapus: 34 },
  { day: 5, dihapus: 56 },
  { day: 6, dihapus: 48 },
  { day: 7, dihapus: 58 },
  { day: 9, dihapus: 68 },
  { day: 10, dihapus: 98 },
  { day: 11, dihapus: 120 },
];

const Features2 = () => {
  const cardRef = useRef<HTMLDivElement>(null);
  const isChartInView = useInView(cardRef, { once: true, amount: 0.5 });
  return (
    <section className="section-padding">
      <div className="container-marketing space-y-8">
        {/* Header */}
        <div className="mb-10 space-y-4 lg:mb-15 lg:text-center">
          <SectionTag label="Telemetri" className="lg:justify-center" />
          <h2 className="text-4xxl max-w-3xl leading-tight font-semibold tracking-tight text-balance md:text-5xl lg:mx-auto">
            Statistik per sesi live yang jelas, <span className="text-gradient">tanpa menebak-nebak</span>
          </h2>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-5">
          {/* Chart Card - spans 2 columns */}
          <div ref={cardRef} className="col-span-1 lg:col-span-2">
          <HudPanel className="h-full" innerClassName="relative h-full overflow-hidden p-6 lg:min-h-[26rem] lg:p-8">
            {/* Garis pindai di atas grafik. */}
            <div className="cyber-scanline pointer-events-none absolute inset-x-0 top-0" aria-hidden="true" />
            <div className="relative h-full gap-6 p-0">
              <div className="text-muted-foreground mb-5 flex items-center justify-between font-mono text-[0.7rem] tracking-widest uppercase">
                <span>Sesi: Mabar Mobile Legends</span>
                <span className="text-destructive flex items-center gap-1.5">
                  <span className="bg-destructive size-1.5 animate-pulse rounded-full" />
                  Live
                </span>
              </div>
              {/* Content overlay */}
              <div className="relative z-10 flex max-w-xs flex-col gap-3">
                <div className="clip-corner-sm border-primary/50 bg-primary/10 text-primary flex aspect-square size-10 items-center justify-center border p-2">
                  <ChartPie className="h-4.5 w-4.5" />
                </div>
                <h3 className="text-accent-foreground text-lg font-bold lg:text-xl">
                  Lihat setiap serangan sekilas
                </h3>
                <p className="text-muted-foreground leading-snug lg:text-lg">
                  Grafik spam per menit di tiap sesi, termasuk saat bot menyerang
                  tiba-tiba. Contoh data demo.
                </p>
              </div>

              {/* Chart */}
              <div className="pointer-events-auto h-48 w-full lg:absolute lg:right-0 lg:bottom-0 lg:h-80">
                {isChartInView && (
                  <ChartContainer
                    config={{
                      normal: {
                        label: 'Pesan wajar',
                        color: 'var(--chart-1)',
                      },
                      spam: {
                        label: 'Spam judol',
                        color: 'var(--chart-3)',
                      },
                    }}
                    className="h-full w-full [&_.recharts-yAxis_.recharts-cartesian-axis-tick-value]:hidden [&_.recharts-yAxis_.recharts-cartesian-axis-tick-value]:lg:block"
                  >
                    <LineChart
                      data={MAIN_CHART_DATA}
                      margin={{ right: 24, left: 0 }}
                      className="-ml-14 lg:-ml-6"
                    >
                      <CartesianGrid
                        strokeDasharray="none"
                        stroke="var(--border)"
                        opacity={0.3}
                        horizontal={true}
                        vertical={false}
                        horizontalCoordinatesGenerator={(props) => {
                          // Recharts 3: scale adalah objek dengan metode map(), bukan fungsi.
                          const scale = props.yAxis?.scale;
                          if (!scale) return [];
                          return [50, 100, 150, 200].flatMap((v) => {
                            const y = scale.map(v);
                            return y === undefined ? [] : [y];
                          });
                        }}
                      />
                      <XAxis
                        dataKey="menit"
                        tickLine={false}
                        axisLine={true}
                        tickMargin={8}
                        tick={{ fill: 'var(--border)', opacity: 0.7 }}
                        tickFormatter={(value, index) => {
                          // Tampilkan hanya 3 label yang merata: menit 15, 30, 45
                          if (index === 3 || index === 6 || index === 9) {
                            return `${value}′`;
                          }
                          return '';
                        }}
                        interval={0}
                        padding={{ left: 0, right: 0 }}
                        stroke="var(--border)"
                      />
                      <YAxis
                        tickLine={false}
                        axisLine={true}
                        tickMargin={8}
                        tick={{ fill: 'var(--border)', opacity: 0.5 }}
                        ticks={[50, 100, 150]}
                        stroke="var(--border)"
                        domain={[0, 200]}
                      />
                      <ChartTooltip
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            return (
                              <div className="bg-background flex flex-col items-center gap-2 rounded-lg border p-3 text-xs shadow-md">
                                {[
                                  {
                                    label: 'Pesan wajar',
                                    value: payload[0]?.value,
                                    note: 'dibiarkan',
                                    noteClass:
                                      'inline-block rounded-sm bg-green-600/15 px-2 py-1  font-medium text-green-500',
                                  },
                                  {
                                    label: 'Spam judol',
                                    value: payload[1]?.value,
                                    note: 'dihapus',
                                    noteClass:
                                      'inline-block rounded-sm bg-red-600/15 px-2 py-1  font-medium text-red-400',
                                  },
                                ].map((item) => (
                                  <div
                                    key={item.label}
                                    className="flex items-center gap-3"
                                  >
                                    <span className="text-muted-foreground">
                                      {item.label}
                                    </span>
                                    <div className="flex items-center gap-2">
                                      <span className="text-accent-foreground font-medium">
                                        {item.value}
                                      </span>
                                      <span className={item.noteClass}>
                                        {item.note}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Line
                        dataKey="normal"
                        type="monotone"
                        stroke="var(--chart-1)"
                        strokeWidth={2}
                        dot={false}
                        activeDot={{
                          r: 6,
                          fill: 'var(--chart-1)',
                          stroke: 'var(--chart-1)',
                          strokeWidth: 2,
                        }}
                      />
                      <Line
                        dataKey="spam"
                        type="monotone"
                        stroke="var(--chart-3)"
                        strokeWidth={2}
                        dot={false}
                        activeDot={{
                          r: 6,
                          fill: 'var(--chart-3)',
                          stroke: 'var(--chart-3)',
                          strokeWidth: 2,
                        }}
                      />
                    </LineChart>
                  </ChartContainer>
                )}
              </div>
            </div>
          </HudPanel>
          </div>

          {/* Stats Card */}
          <HudPanel tone="danger" className="col-span-1" innerClassName="relative h-full overflow-hidden p-6 lg:p-8">
            <div className="flex flex-col gap-6 p-0 lg:gap-8">
              <div className="relative z-10 flex flex-col gap-3">
                <div className="clip-corner-sm border-destructive/50 bg-destructive/10 text-destructive flex aspect-square size-10 items-center justify-center border p-2">
                  <ChartBar className="h-4.5 w-4.5" />
                </div>
                <h3 className="text-accent-foreground text-lg font-bold lg:text-xl">
                  Aksi otomatis yang kamu atur
                </h3>
                <p className="text-muted-foreground leading-snug lg:text-lg">
                  Hapus, timeout, atau ban dengan aturan eskalasi per pelanggar,
                  dan semuanya tercatat.
                </p>
              </div>

              <div>
                {/* Total Section */}
                <div className="flex items-center justify-between gap-5 lg:items-stretch">
                  <div className="w-1/2">
                    <span className="text-xs font-bold lg:text-sm">
                      Spam dihapus
                    </span>
                    <div className="mt-2 flex items-center gap-3">
                      <NumberTicker
                        startValue={1180}
                        value={1284}
                        className="text-4xxl font-mono font-semibold lg:text-5xl"
                      />
                      <span className="rounded-full bg-green-600/10 px-1.5 py-0.5 text-xs font-medium text-green-700 dark:text-green-400">
                        +10,4%
                      </span>
                    </div>
                    <p className="text-muted-foreground text-xs lg:mt-2">
                      7 hari terakhir
                    </p>
                  </div>

                  {/* Small Chart */}
                  <div className="relative flex-1">
                    {isChartInView && (
                      <ChartContainer
                        config={{
                          dihapus: {
                            label: 'Dihapus',
                            color: 'var(--chart-2)',
                          },
                        }}
                        className="h-full w-full"
                      >
                        <AreaChart
                          data={SMALL_CHART_DATA}
                          margin={{ top: 0, right: 0, left: 0, bottom: 0 }}
                        >
                          <defs>
                            <linearGradient
                              id="runGradient"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="0%"
                                stopColor="var(--chart-2)"
                                stopOpacity={0.4}
                              />
                              <stop
                                offset="100%"
                                stopColor="var(--chart-2)"
                                stopOpacity={0}
                              />
                            </linearGradient>
                          </defs>
                          <Area
                            dataKey="dihapus"
                            stroke="var(--chart-2)"
                            fill="url(#runGradient)"
                            strokeWidth={2}
                            dot={false}
                            type="monotone"
                          />
                        </AreaChart>
                      </ChartContainer>
                    )}
                  </div>
                </div>

                <Separator className="mt-5 mb-8 lg:mt-6" />

                {/* Bottom Stats Row */}
                <div className="grid grid-cols-3 gap-3">
                  {[
                    {
                      label: 'Di-timeout',
                      value: '86',
                      change: '+12%',
                      changeClass: 'bg-red-600/10 text-red-700 dark:text-red-400',
                    },
                    {
                      label: 'Di-ban',
                      value: '23',
                      change: '+6%',
                      changeClass: 'bg-green-600/10 text-green-700 dark:text-green-400',
                    },
                    {
                      label: 'Dibatalkan (Undo)',
                      value: '4',
                      change: '-51%',
                      changeClass: 'bg-red-600/10 text-red-700 dark:text-red-400',
                    },
                  ].map((stat, idx) => (
                    <div
                      className="flex flex-col justify-between md:gap-1"
                      key={idx}
                    >
                      <div className="text-muted-foreground leading-tighter text-xs md:text-sm">
                        {stat.label}
                      </div>
                      <div className="flex items-center justify-start gap-2">
                        <span className="font-mono text-xl font-semibold md:text-2xl">
                          {stat.value}
                        </span>
                        <span
                          className={cn(
                            'rounded-full text-xs font-medium',
                            stat.changeClass,
                          )}
                        >
                          {stat.change}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </HudPanel>
        </div>

        {/* Spesifikasi singkat */}
        <SpecStrip />

        <div className="flex justify-center">
          <Button
            variant="secondary"
            className="clip-corner border-primary/50 bg-primary/10 hover:bg-primary/20 max-w-64 flex-1 border font-mono tracking-wider uppercase"
            asChild
          >
            <Link href="/login">Coba Demo</Link>
          </Button>
        </div>
      </div>
    </section>
  );
};

const SPECS = [
  { icon: Activity, value: '100+', title: 'Pola judol', description: 'Kata, tautan, dan penyamaran khas judol Indonesia, diperbarui terus.' },
  { icon: Brain, value: 'AI', title: 'Model untuk pesan abu-abu', description: 'Pesan yang meragukan dinilai model bahasa Indonesia sebelum ditindak.' },
  { icon: Zap, value: 'Demo', title: 'Live Simulasi', description: 'Coba semua fitur dengan chat tiruan, tanpa harus live sungguhan.' },
  { icon: GitBranch, value: 'OBS', title: 'Donasi & overlay', description: 'Alert donasi di layar live; pesan donasi berisi judol otomatis disembunyikan.' },
];

const SpecStrip = () => (
  <div className="grid grid-cols-1 gap-px overflow-hidden border sm:grid-cols-2 lg:grid-cols-4" style={{ background: 'var(--border)' }}>
    {SPECS.map((spec) => {
      const Icon = spec.icon;
      return (
        <div key={spec.title} className="bg-background group relative flex flex-col gap-2 p-5 transition-colors hover:bg-primary/5">
          <div className="flex items-center justify-between">
            <Icon className="text-primary size-4" />
            <span className="text-primary font-mono text-sm font-semibold tracking-wider">{spec.value}</span>
          </div>
          <h4 className="text-base font-semibold">{spec.title}</h4>
          <p className="text-muted-foreground text-sm leading-snug">{spec.description}</p>
          <span className="bg-primary absolute bottom-0 left-0 h-px w-0 shadow-[0_0_8px_var(--primary)] transition-all duration-500 group-hover:w-full" aria-hidden="true" />
        </div>
      );
    })}
  </div>
);

export default Features2;
