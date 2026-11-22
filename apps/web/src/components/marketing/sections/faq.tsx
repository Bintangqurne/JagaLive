import { SectionTag } from '@/components/marketing/cyber';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/marketing/ui/accordion';
import { FAQ } from '@/lib/marketing';

export default function FaqSection() {
  return (
    <section id="faq" className="section-padding container-marketing scroll-mt-20">
      <div className="mx-auto max-w-3xl">
        <div className="mb-10 space-y-4 lg:mb-15 lg:text-center">
          <SectionTag label="FAQ" className="lg:justify-center" />
          <h2 className="text-4xxl leading-tight font-semibold tracking-tight text-balance md:text-5xl lg:text-6xl">
            Pertanyaan yang <span className="text-gradient">sering muncul</span>
          </h2>
        </div>
        <Accordion type="single" collapsible className="space-y-3">
          {FAQ.map((item, index) => (
            <AccordionItem
              key={item.q}
              value={item.q}
              className="clip-corner-sm data-[state=open]:border-primary/50 data-[state=open]:bg-primary/5 border px-5 transition-colors last:border-b"
            >
              <AccordionTrigger className="gap-4 text-left text-lg hover:no-underline">
                <span className="flex gap-4">
                  <span className="text-primary pt-1 font-mono text-xs">Q{String(index + 1).padStart(2, '0')}</span>
                  <span>{item.q}</span>
                </span>
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground ps-10 text-base text-pretty">{item.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
