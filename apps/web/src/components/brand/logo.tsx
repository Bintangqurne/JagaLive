import Link from "next/link";

import { PRODUCT_NAME } from "@jagalive/shared";
import { cn } from "@/lib/utils";

/** Tanda merek: perisai dengan garis "chat". */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("size-7 shrink-0", className)}
    >
      <path
        d="M16 2.5 27 6.6v8.2c0 6.6-4.4 11.7-11 14.7C9.4 26.5 5 21.4 5 14.8V6.6L16 2.5Z"
        fill="#9A5CD0"
      />
      <path
        d="M11 12.2h10M11 16h7M11 19.8h4.5"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface LogoProps {
  className?: string;
  iconClassName?: string;
  href?: string;
  noLink?: boolean;
}

export function Logo({ className, iconClassName, href = "/", noLink = false }: LogoProps) {
  const Element = noLink ? "div" : Link;
  return (
    <Element
      href={href}
      className={cn("flex items-center gap-2 text-xl font-semibold tracking-tight", className)}
    >
      <LogoMark className={iconClassName} />
      <span>{PRODUCT_NAME}</span>
    </Element>
  );
}
