import type { MetadataRoute } from "next";

import { getDocs } from "@/lib/content";

const BASE = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const docs = await getDocs();
  const pages = ["", "/cek", "/pricing", "/changelog", "/docs", "/privacy", "/terms"];
  return [
    ...pages.map((path) => ({ url: `${BASE}${path}`, changeFrequency: "weekly" as const, priority: path === "" ? 1 : 0.6 })),
    ...docs.map((doc) => ({ url: `${BASE}/docs/${doc.slug}`, changeFrequency: "monthly" as const, priority: 0.5 })),
  ];
}
