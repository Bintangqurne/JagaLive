import AIAutomation from '@/components/marketing/sections/ai-automation';
import FaqSection from '@/components/marketing/sections/faq';
import Features from '@/components/marketing/sections/features';
import FeaturesTabsSection from '@/components/marketing/sections/features-tabs';
import Features2 from '@/components/marketing/sections/features2';
import Hero from '@/components/marketing/sections/hero';
import LiveDemo from '@/components/marketing/sections/live-demo';
import PricingSection from '@/components/marketing/sections/pricing-section';
import ScanTeaser from '@/components/marketing/sections/scan-teaser';

// Harga dibaca dari tabel Plan; segarkan tiap 5 menit.
export const revalidate = 300;

export default function HomePage() {
  return (
    <>
      <Hero />
      <FeaturesTabsSection />
      <AIAutomation />
      <Features />
      <Features2 />
      <LiveDemo />
      <ScanTeaser />
      <PricingSection />
      <FaqSection />
    </>
  );
}
