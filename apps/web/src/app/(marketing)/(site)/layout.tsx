import { Footer } from "@/components/marketing/footer";
import { Navbar } from "@/components/marketing/navbar";
import { SmoothScroll } from "@/components/marketing/smooth-scroll";
import { MarketingSurface } from "@/components/marketing/surface";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <MarketingSurface>
      <SmoothScroll />
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </MarketingSurface>
  );
}
