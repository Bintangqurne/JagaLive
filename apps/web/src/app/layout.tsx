import type { Metadata } from "next";
import { Poppins } from "next/font/google";

import { PRODUCT_NAME } from "@jagalive/shared";
import { Toaster } from "@/components/ui/sonner";
import { DEFAULT_THEME_PRESET, themePresetBootScript } from "@/lib/theme";
import { cn } from "@/lib/utils";

import "./globals.css";
import { Providers } from "./providers";

// Satu font untuk seluruh aplikasi: landing, dashboard, admin, dan label HUD.
const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["300", "400", "500", "600", "700", "800"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  openGraph: { siteName: PRODUCT_NAME, locale: "id_ID", type: "website" },
  title: { default: `${PRODUCT_NAME} — Moderator live chat anti-judol`, template: `%s · ${PRODUCT_NAME}` },
  description:
    "Hapus spam judi online dari live chat YouTube secara otomatis saat kamu live. Tanpa akses untuk mengubah channel kamu.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: kelas terang/gelap dan data-preset dipasang skrip sebelum React jalan
    <html
      lang="id"
      suppressHydrationWarning
      data-preset={DEFAULT_THEME_PRESET}
      className={cn(poppins.variable)}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themePresetBootScript }} />
      </head>
      <body className="group/body antialiased">
        <Providers>{children}</Providers>
        <Toaster />
      </body>
    </html>
  );
}
