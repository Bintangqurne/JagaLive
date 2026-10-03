import { cn } from '@/lib/utils';

/**
 * Pembungkus tampilan Plasma: mengaktifkan token tema asli Plasma (`.surface-marketing`),
 * variabel tinggi header, serta dekorasi latar blur + noise seperti layout root template aslinya.
 */
export function MarketingSurface({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'surface-marketing relative flex min-h-screen flex-col [--header-height:calc(var(--spacing)*17)]',
        className,
      )}
    >
      {/* Background Blur */}
      <div className="bg-background/10 absolute inset-0 z-[-2] backdrop-blur-[85px] will-change-transform md:backdrop-blur-[170px]" />
      {/* Noise Background */}
      <div
        className="absolute inset-0 z-[-1] size-full opacity-70 mix-blend-overlay dark:md:opacity-100"
        style={{
          background:
            'url(/images/noise.webp) lightgray 0% 0% / 83.69069695472717px 83.69069695472717px repeat',
        }}
      />
      {children}
    </div>
  );
}
