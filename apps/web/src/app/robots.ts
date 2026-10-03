import type { MetadataRoute } from "next";

const BASE = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

// Hanya halaman publik yang boleh diindeks; area akun dan API tidak.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/admin", "/onboarding", "/login", "/register", "/api"] },
    sitemap: `${BASE}/sitemap.xml`,
  };
}
