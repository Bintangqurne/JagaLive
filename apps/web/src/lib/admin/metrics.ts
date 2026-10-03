/** Rumus metrik bisnis (murni, tanpa database) supaya mudah diuji. */

export interface SubscriptionLike {
  status: "TRIAL" | "ACTIVE" | "PAST_DUE" | "CANCELED";
  billingCycle: "MONTHLY" | "YEARLY";
  priceMonthly: number;
  priceYearly: number;
}

/** Nilai bulanan sebuah langganan; paket tahunan dibagi 12. */
export function monthlyValue(s: Pick<SubscriptionLike, "billingCycle" | "priceMonthly" | "priceYearly">): number {
  return s.billingCycle === "YEARLY" ? Math.round(s.priceYearly / 12) : s.priceMonthly;
}

export interface BusinessMetrics {
  mrr: number;
  payingCustomers: number;
  /** Persen (satu desimal): pelanggan berbayar yang batal/menunggak dari semua pelanggan berbayar. */
  churnRate: number;
  arpu: number;
}

/** MRR, jumlah pelanggan berbayar aktif, churn, dan ARPU. Paket gratis tidak dihitung. */
export function computeBusinessMetrics(subscriptions: readonly SubscriptionLike[]): BusinessMetrics {
  const paying = subscriptions.filter((s) => s.priceMonthly > 0);
  const active = paying.filter((s) => s.status === "ACTIVE" || s.status === "TRIAL");
  const lost = paying.filter((s) => s.status === "CANCELED" || s.status === "PAST_DUE");
  const mrr = active.reduce((sum, s) => sum + monthlyValue(s), 0);
  const denominator = active.length + lost.length;
  return {
    mrr,
    payingCustomers: active.length,
    churnRate: denominator === 0 ? 0 : Math.round((lost.length / denominator) * 1000) / 10,
    arpu: active.length === 0 ? 0 : Math.round(mrr / active.length),
  };
}
