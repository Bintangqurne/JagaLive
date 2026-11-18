import { PLAN_DEFINITIONS } from '@jagalive/shared';
import { Clapperboard, Gamepad2, GraduationCap, Mic, Music, Trophy } from 'lucide-react';
import Link from 'next/link';

import { Logo } from '@/components/brand/logo';
import { NAV_LINKS } from '@/components/marketing/nav-links';
import { Button } from '@/components/marketing/ui/button';

const LEGAL_LINKS = [
  { name: 'Privasi', href: '/privacy' },
  { name: 'Syarat', href: '/terms' },
];

const CONTENT_ICONS = [
  { name: 'Gaming', icon: <Gamepad2 className="size-7 lg:size-10" /> },
  { name: 'Musik', icon: <Music className="size-7 lg:size-10" /> },
  { name: 'Talkshow & podcast', icon: <Mic className="size-7 lg:size-10" /> },
  { name: 'Belajar online', icon: <GraduationCap className="size-7 lg:size-10" /> },
  { name: 'Olahraga', icon: <Trophy className="size-7 lg:size-10" /> },
  { name: 'Hiburan', icon: <Clapperboard className="size-7 lg:size-10" /> },
];

const Footer = () => {
  return (
    <footer className="section-padding relative overflow-hidden">
      <div className="container-marketing text-center">
        <p className="text-accent-foreground">
          Untuk kreator YouTube Indonesia di semua jenis konten live
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-6 sm:justify-center lg:mt-10 lg:gap-16">
          {CONTENT_ICONS.map((item) => (
            <div
              key={item.name}
              className="text-accent-foreground"
              title={item.name}
              role="img"
              aria-label={item.name}
            >
              {item.icon}
            </div>
          ))}
        </div>

        <Logo
          className="mt-20 justify-center lg:mt-30"
          iconClassName="h-12 lg:h-16"
        />

        <h2 className="my-8 text-2xl lg:my-6 lg:text-5xl">
          Pasang sekali. <span className="text-gradient">Live tenang selamanya.</span>
        </h2>

        <div className="mx-auto flex max-w-sm justify-center gap-4.5">
          <Button className="flex-1" asChild>
            <Link href="/login">Coba Demo</Link>
          </Button>
          <Button
            variant="secondary"
            className="border-input bg-accent flex-1 border"
            asChild
          >
            <Link href="/docs">Baca Panduan</Link>
          </Button>
        </div>

        <p className="mt-3 text-sm">Gratis {PLAN_DEFINITIONS[0]!.liveHoursQuota} jam live per bulan · Tanpa kartu kredit</p>
      </div>

      <div className="container-marketing mt-20 flex flex-col-reverse justify-between gap-8 text-xs lg:mt-30 lg:flex-row">
        <div className="flex items-center justify-between gap-2">
          <p className="">
            © {new Date().getFullYear()} JagaLive — Dibuat untuk kreator Indonesia.
          </p>{' '}
          <div className="flex items-center gap-7 lg:hidden">
            {LEGAL_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="transition-opacity hover:opacity-80"
              >
                {link.name}
              </Link>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 lg:justify-center lg:gap-8">
          {NAV_LINKS.map((link, index) => (
            <Link
              key={index}
              href={link.href}
              className="transition-opacity hover:opacity-80"
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="hidden items-center gap-7 lg:flex">
          {LEGAL_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="transition-opacity hover:opacity-80"
            >
              {link.name}
            </Link>
          ))}
        </div>
      </div>

      <GradientSVG className="absolute right-0 bottom-0 -z-10 origin-bottom-right scale-50 rotate-30 md:scale-100 md:rotate-0" />
    </footer>
  );
};

export { Footer };

const GradientSVG = (props: React.SVGProps<SVGSVGElement>) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={1728}
      height={846}
      fill="none"
      {...props}
    >
      <path
        fill="#D9D9D9"
        d="M1177.53 861.277 916.196 671.842l219.414 1.229 577.9 192.473 175.12 108.362-711.1-112.629Z"
      />
      <path
        fill="url(#a)"
        d="M1177.53 861.277 916.196 671.842l219.414 1.229 577.9 192.473 175.12 108.362-711.1-112.629Z"
      />
      <path
        stroke="url(#b)"
        strokeWidth={0.382}
        d="M1177.53 861.277 916.196 671.842l219.414 1.229 577.9 192.473 175.12 108.362-711.1-112.629Z"
      />
      <path
        fill="url(#c)"
        d="m1170.06 635.181 383.29 10.476c89.05 23.364-95.87-.687-14.62 49.327 129.26 79.561 496.5 237.203 415.69 243.884-131.61 10.88-539.49-145.574-692.48-205.16-122.39-47.67-112.25-85.547-91.88-98.527Z"
      />
      <path
        fill="url(#d)"
        d="M-589.438 206.029 1045.4 512.02l232.91 49.794-97.31 27.814-306.061 28.434c-52.525-1.145-204.218-25.902-390.785-115.779C320.26 423.329-330.864 259.672-589.438 206.029l-82.447-15.432c18.417 2.695 46.676 8.01 82.447 15.432Z"
      />
      <g filter="url(#e)">
        <path
          fill="url(#f)"
          d="m1178.94 817.498 871.42 102.661-430.03-28.582-441.39-74.079Z"
        />
      </g>
      <defs>
        <linearGradient
          id="a"
          x1={1421.68}
          x2={1373.8}
          y1={757.825}
          y2={919.52}
          gradientUnits="userSpaceOnUse"
        >
          <stop offset={0} stopColor="#4C8DFF" />
          <stop offset={0.582} stopColor="#FD6118" />
        </linearGradient>
        <linearGradient
          id="b"
          x1={1421.68}
          x2={1373.81}
          y1={757.825}
          y2={919.427}
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#38A3FF" />
          <stop offset={1} stopColor="#38A3FF" stopOpacity={0} />
        </linearGradient>
        <linearGradient
          id="c"
          x1={1151.22}
          x2={1703.59}
          y1={674.289}
          y2={839.434}
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#0567FB" />
          <stop offset={0.514} stopColor="#3D86FF" />
          <stop offset={1} stopColor="#FF8A4C" />
        </linearGradient>
        <linearGradient
          id="d"
          x1={564.644}
          x2={509.973}
          y1={350.376}
          y2={534.962}
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#2F7BFF" />
          <stop offset={1} stopColor="#6EA8FF" />
        </linearGradient>
        <linearGradient
          id="f"
          x1={1801.48}
          x2={1525.2}
          y1={895.985}
          y2={590.241}
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#38A3FF" />
          <stop offset={1} stopColor="#FF8A4C" />
        </linearGradient>
        <filter
          id="e"
          width={907.452}
          height={138.693}
          x={1160.92}
          y={799.482}
          colorInterpolationFilters="sRGB"
          filterUnits="userSpaceOnUse"
        >
          <feFlood floodOpacity={0} result="BackgroundImageFix" />
          <feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur
            result="effect1_foregroundBlur_401_39876"
            stdDeviation={9.008}
          />
        </filter>
      </defs>
    </svg>
  );
};
