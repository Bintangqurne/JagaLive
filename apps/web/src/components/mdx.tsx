import { Info } from "lucide-react";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";

import { StudioStep, type StudioStepId } from "@/components/studio-step";
import { cn } from "@/lib/utils";

function DocStudioStep(props: { step: StudioStepId; caption: string }) {
  return <StudioStep {...props} className="not-prose my-6 max-w-lg" />;
}

function Callout({ children }: { children: React.ReactNode }) {
  return (
    <aside className="not-prose clip-corner-sm bg-primary/5 border-primary/30 my-6 flex gap-3 border border-l-2 border-l-primary p-4 text-sm">
      <Info className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="[&>p]:m-0">{children}</div>
    </aside>
  );
}

const components = { StudioStep: DocStudioStep, Callout };

/** Merender isi MDX (dari content/) dengan gaya typography. */
export function Mdx({ source, className }: { source: string; className?: string }) {
  return (
    <div
      className={cn(
        "prose prose-neutral dark:prose-invert prose-headings:scroll-mt-24 prose-headings:font-semibold prose-a:text-primary max-w-none",
        "prose-h2:border-primary prose-h2:border-l-2 prose-h2:pl-3 prose-strong:text-foreground prose-li:marker:text-primary",
        "prose-code:before:content-none prose-code:after:content-none prose-code:bg-primary/10 prose-code:text-primary prose-code:px-1.5 prose-code:py-0.5 prose-code:font-medium",
        className,
      )}
    >
      <MDXRemote source={source} components={components} options={{ mdxOptions: { remarkPlugins: [remarkGfm] } }} />
    </div>
  );
}
