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
        <h2 className="text-4xxl mb-10 leading-none tracking-tight text-balance md:text-5xl lg:mb-15 lg:text-center lg:text-6xl">
          Pertanyaan yang <span className="text-gradient">sering muncul</span>
        </h2>
        <Accordion type="single" collapsible>
          {FAQ.map((item) => (
            <AccordionItem key={item.q} value={item.q}>
              <AccordionTrigger className="text-left text-lg">{item.q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground text-base text-pretty">{item.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
