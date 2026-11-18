'use client';

import {
  Activity,
  Brain,
  Briefcase,
  Building,
  Check,
  Minus,
  Rocket,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { Button } from '@/components/marketing/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/marketing/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@/components/marketing/ui/select';
import type { PublicPlan } from '@/lib/plans';
import { cn } from '@/lib/utils';
import { formatRupiah } from '@jagalive/shared';

type Cycle = 'MONTHLY' | 'YEARLY';
type FeatureValueType = string | boolean;
type CategoryKey = 'core' | 'detection';

interface Plan {
  name: string;
  description: string;
  icon: React.ElementType;
  price: { monthly: number; yearly: number };
  button: { text: string; href: string };
  features: Record<CategoryKey, { name: string; value: FeatureValueType }[]>;
}

const PLAN_ICONS: Record<string, React.ElementType> = {
  Free: Rocket,
  Pro: Briefcase,
  Business: Building,
};

const CATEGORY_CONFIG: Record<CategoryKey, { name: string; icon: React.ElementType }> = {
  core: { name: 'Kuota dan Cakupan', icon: Activity },
  detection: { name: 'Deteksi dan Analitik', icon: Brain },
};

function toPlan(plan: PublicPlan): Plan {
  const price = plan.priceMonthly;
  return {
    name: plan.name,
    description: plan.description ?? '',
    icon: PLAN_ICONS[plan.name] ?? Rocket,
    price: { monthly: plan.priceMonthly, yearly: plan.priceYearly },
    button: {
      text: price === 0 ? 'Mulai Gratis' : `Pilih ${plan.name}`,
      href: `/login?plan=${plan.name.toLowerCase()}`,
    },
    features: {
      core: [
        {
          name: 'Kuota jam live',
          value: plan.liveHoursQuota === null ? 'Tanpa batas' : `${plan.liveHoursQuota} jam\nper bulan`,
        },
        { name: 'Jumlah channel', value: `${plan.maxChannels} channel` },
        { name: 'Penyimpanan log', value: `${plan.logRetentionDays} hari` },
        { name: 'Biaya platform donasi', value: `${plan.donationFeePercent}%` },
        { name: 'Eskalasi otomatis', value: true },
        { name: 'Whitelist kata dan user', value: true },
        { name: 'Mode simulasi', value: true },
      ],
      detection: [
        { name: 'Deteksi berbasis kata dan pola', value: true },
        { name: 'Deteksi berbasis AI', value: plan.aiDetection },
        { name: 'Analitik sesi lengkap', value: plan.analytics },
        { name: 'Undo dan lapor salah deteksi', value: true },
        { name: 'Reputasi lintas channel', value: true },
        { name: 'Live Monitor real-time', value: true },
      ],
    },
  };
}

const PricingTable = ({ plans: publicPlans }: { plans: PublicPlan[] }) => {
  const plans = publicPlans.map(toPlan);
  const [selectedPlan, setSelectedPlan] = useState('0');
  const [cycle, setCycle] = useState<Cycle>('MONTHLY');

  return (
    <div className="space-y-15 md:space-y-20 lg:space-y-30">
      <div className="flex justify-center">
        <div role="group" aria-label="Periode tagihan" className="bg-muted inline-flex rounded-full p-1">
          {(['MONTHLY', 'YEARLY'] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={cycle === value}
              onClick={() => setCycle(value)}
              className={cn(
                'rounded-full px-5 py-2 text-sm transition-colors',
                cycle === value ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {value === 'MONTHLY' ? 'Bulanan' : 'Tahunan'}
              {value === 'YEARLY' && <span className="text-secondary-foreground ml-1.5 text-xs opacity-80">hemat ±2 bulan</span>}
            </button>
          ))}
        </div>
      </div>

      {/* Mobile Pricing Table */}
      <div className="lg:hidden">
        <div className="mb-8 grid gap-6">
          {plans.map((planItem) => (
            <PricingCard key={planItem.name} plan={planItem} cycle={cycle} />
          ))}
        </div>

        {/* Mobile Feature Comparison */}
        <FeatureComparison
          plans={plans}
          layout="mobile"
          selectedPlan={selectedPlan}
          onPlanChange={setSelectedPlan}
        />
      </div>

      {/* Desktop Pricing Table */}
      <div className="hidden overflow-x-auto lg:block">
        <div className="min-w-[800px]">
          <div className="grid grid-cols-4 gap-6">
            <div className="p-0"></div>
            {plans.map((plan) => (
              <PricingCard key={plan.name} plan={plan} cycle={cycle} />
            ))}
          </div>
          <FeatureComparison plans={plans} layout="desktop" />
        </div>
      </div>
    </div>
  );
};

const PricingCard = ({
  plan,
  cycle,
  className,
}: {
  plan: Plan;
  cycle: Cycle;
  className?: string;
}) => {
  const isPro = plan.name === 'Pro';
  const price = cycle === 'MONTHLY' ? plan.price.monthly : plan.price.yearly;

  return (
    <Card
      className={cn(
        'relative overflow-hidden shadow-none dark:bg-[#07070e]',
        isPro &&
          'before:absolute before:inset-0 before:rounded-md before:bg-gradient-to-tr before:from-[var(--chart-1)]/10 before:via-[var(--chart-2)] before:to-[var(--chart-3)] before:mask-b-from-40% before:mask-b-to-80%',
        isPro &&
          'after:bg-card after:absolute after:inset-[1px] after:rounded-[calc(var(--radius)-1px)] dark:after:bg-[#07070e]',
        className,
      )}
    >
      <div
        className={cn(
          'relative z-10 flex h-full flex-col justify-between gap-6',
        )}
      >
        <div className="flex h-full items-center justify-between gap-6 lg:flex-col lg:items-start">
          <CardHeader className="flex-1 gap-4">
            <CardTitle className="text-3xl tracking-tight md:text-4xl">
              {plan.name}
            </CardTitle>
            <CardDescription className="text-base leading-snug md:text-lg lg:text-xl">
              {plan.description}
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col items-baseline gap-1 font-medium tracking-tight md:flex-row lg:flex-wrap">
            <span className="font-azeret-mono text-4xxl leading-none md:text-5xl lg:text-3xl xl:text-4xl">
              {price === 0 ? 'Gratis' : formatRupiah(price)}
            </span>
            {price > 0 && (
              <span className="text-muted-foreground text-lg md:text-xl">
                / {cycle === 'MONTHLY' ? 'bulan' : 'tahun'}
              </span>
            )}
          </CardContent>
        </div>
        <CardFooter className="">
          <Button variant="secondary" className="h-12 w-full" asChild>
            <Link href={plan.button.href}>{plan.button.text}</Link>
          </Button>
        </CardFooter>
      </div>
    </Card>
  );
};

const FeatureValue = ({ value }: { value: FeatureValueType }) => {
  if (typeof value === 'boolean') {
    return (
      <div
        className={cn(
          `flex size-5.5 items-center justify-center rounded-full`,
          value ? 'bg-secondary' : 'bg-muted',
        )}
      >
        {value ? (
          <Check className={cn('size-3.5')} />
        ) : (
          <Minus className={cn('size-3.5')} />
        )}
        <span className="sr-only">{value ? 'Termasuk' : 'Tidak termasuk'}</span>
      </div>
    );
  }

  return (
    <div>
      {value.split('\n').map((line, idx) =>
        idx === 0 ? (
          <span key={idx} className="text-accent-foreground text-sm">
            {line}
          </span>
        ) : (
          <span key={idx} className="text-muted-foreground block text-xs">
            {line}
          </span>
        ),
      )}
    </div>
  );
};

const FeatureComparison = ({
  plans,
  layout = 'mobile',
  selectedPlan,
  onPlanChange,
}: {
  plans: Plan[];
  layout?: 'mobile' | 'desktop';
  selectedPlan?: string;
  onPlanChange?: (planIndex: string) => void;
}) => {
  if (layout === 'mobile') {
    const selectedPlanIndex = parseInt(selectedPlan || '0');
    const plan = plans[selectedPlanIndex] ?? plans[0];
    if (!plan) return null;

    return (
      <div className="space-y-14">
        {(Object.entries(plan.features) as [CategoryKey, Plan['features'][CategoryKey]][]).map(
          ([category, features], index) => {
            const categoryInfo = CATEGORY_CONFIG[category];

            return (
              <div key={category} className="space-y-5.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <div className="from-muted/30 via-muted/10 to-card flex aspect-square size-10 items-center justify-center rounded-md border bg-gradient-to-r p-2">
                      <categoryInfo.icon className="size-4.5" />
                    </div>
                    <h3 className="">{categoryInfo.name}</h3>
                  </div>
                  {index === 0 && (
                    <Select value={selectedPlan} onValueChange={onPlanChange}>
                      <SelectTrigger
                        aria-label="Pilih paket untuk dibandingkan"
                        className="text-muted-foreground w-28 gap-3 border-0 px-4 text-center"
                      >
                        {plan.name}
                      </SelectTrigger>
                      <SelectContent>
                        {plans.map((planItem, i) => (
                          <SelectItem key={planItem.name} value={i.toString()}>
                            {planItem.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>

                <div className="">
                  {features.map((feature) => (
                    <div
                      key={feature.name}
                      className="flex items-center justify-between border-b py-4"
                    >
                      <span className="text-foreground font-medium">
                        {feature.name}
                      </span>
                      <div className="w-22">
                        <FeatureValue value={feature.value} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          },
        )}
      </div>
    );
  }

  // Desktop layout
  const base = plans[0];
  if (!base) return null;
  return (
    <div className="space-y-14">
      {(Object.entries(CATEGORY_CONFIG) as [CategoryKey, (typeof CATEGORY_CONFIG)[CategoryKey]][]).map(
        ([categoryKey, categoryInfo]) => (
          <div key={categoryKey} className="">
            <div className="flex items-center gap-1.5 ps-6 pb-5.5">
              <div className="from-muted/30 via-muted/10 to-card flex aspect-square size-10 items-center justify-center rounded-md border bg-gradient-to-r p-2">
                <categoryInfo.icon className="size-4.5" />
              </div>
              <h3 className="">{categoryInfo.name}</h3>
            </div>
            {base.features[categoryKey].map((feature, featureIndex) => (
              <div
                key={feature.name}
                className={cn(
                  'grid border-t py-4 lg:grid-cols-4',
                  featureIndex === 0 && 'border-t-0',
                )}
              >
                <span className="inline-flex items-center ps-6 font-medium">
                  {feature.name}
                </span>
                <div className="col-span-3 grid grid-cols-3">
                  {plans.map((plan) => {
                    const planFeature = plan.features[categoryKey][featureIndex];
                    return (
                      <div key={plan.name} className="flex items-center">
                        {planFeature && <FeatureValue value={planFeature.value} />}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ),
      )}
    </div>
  );
};

export { PricingTable };
