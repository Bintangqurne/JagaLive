import { ImageIcon, Info } from "lucide-react";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";

import { cn } from "@/lib/utils";

function ScreenshotPlaceholder({ caption, className }: { caption: string; className?: string }) {
  return (
    <figure className={cn("not-prose my-6 max-w-2xl", className)}>
      <div className="clip-corner bg-primary/5 text-muted-foreground border-primary/30 relative isolate flex aspect-video flex-col items-center justify-center gap-2 border border-dashed">
        <div className="cyber-grid absolute inset-0 -z-10 opacity-70" aria-hidden="true" />
        <ImageIcon className="text-primary/70 size-8" aria-hidden="true" />
        <span className="font-mono text-xs tracking-widest uppercase">Placeholder screenshot</span>
      </div>
      <figcaption className="text-muted-foreground mt-2 text-center font-mono text-xs">{caption}</figcaption>
    </figure>
  );
}

function Callout({ children }: { children: React.ReactNode }) {
  return (
    <aside className="not-prose clip-corner-sm bg-primary/5 border-primary/30 my-6 flex gap-3 border border-l-2 border-l-primary p-4 text-sm">
      <Info className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="[&>p]:m-0">{children}</div>
    </aside>
  );
}

const components = { ScreenshotPlaceholder, Callout };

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
