import { SectionTag } from '@/components/marketing/cyber';
import { PricingTable } from '@/components/marketing/pricing-table';
import { getPlans } from '@/lib/plans';

/** Harga untuk landing page (data dari tabel Plan). */
export default async function PricingSection() {
  const plans = await getPlans();
  return (
    <section id="harga" className="section-padding container-marketing relative scroll-mt-20 space-y-15 md:space-y-20">
      <div className="mx-auto max-w-4xl space-y-4 text-balance sm:text-center">
        <SectionTag label="Harga" className="sm:justify-center" />
        <h2 className="md:text-6xxl text-5xl leading-tight font-semibold tracking-tight text-balance">
          Harga yang <br className="hidden sm:block" />
          <span className="text-gradient">tumbuh bersama live-mu</span>
        </h2>

        <p className="text-muted-foreground leading-snug md:text-lg lg:text-xl">
          Paket dibedakan dari kuota jam live per bulan. Mulai gratis, naik atau turun paket kapan saja.
        </p>
      </div>
      <PricingTable plans={plans} />
    </section>
  );
}
