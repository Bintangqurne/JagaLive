import type { Metadata } from 'next';

import FaqSection from '@/components/marketing/sections/faq';
import PricingSection from '@/components/marketing/sections/pricing-section';

export const metadata: Metadata = {
  title: 'Harga',
  description: 'Paket JagaLive berdasarkan kuota jam live per bulan: Free, Pro, dan Business.',
};

export const revalidate = 300;

export default function PricingPage() {
  return (
    <>
      <PricingSection />
      <FaqSection />
    </>
  );
}
