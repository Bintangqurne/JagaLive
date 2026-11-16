import path from "node:path";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";

// .env berada di root monorepo, bukan di apps/web. Next sudah lebih dulu memuat env dari apps/web
// (tanpa hasil) dan menyimpan cache-nya, jadi pemuatan ulang harus dipaksa (argumen ke-4).
loadEnvConfig(path.resolve(process.cwd(), "../.."), process.env.NODE_ENV !== "production", console, true);

// Header keamanan dasar untuk semua halaman.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  // Paket internal berupa sumber TypeScript (tanpa langkah build).
  transpilePackages: ["@jagalive/db", "@jagalive/detection", "@jagalive/engine","@jagalive/shared"],
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
