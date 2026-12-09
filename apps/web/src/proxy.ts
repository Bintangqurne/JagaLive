import { NextResponse, type NextRequest } from "next/server";

import { decryptSession, SESSION_COOKIE } from "@/lib/auth/session-core";

/**
 * Pemeriksaan optimis (hanya membaca cookie, tanpa database) agar pengunjung tanpa sesi tidak sempat memuat halaman
 * terproteksi. Peran TIDAK diperiksa di sini: cookie bisa memuat peran lama, dan mengalihkan berdasarkan peran itu
 * bertabrakan dengan pengalihan di DAL (redirect tanpa henti). Otorisasi yang sebenarnya, termasuk peran, ada di
 * `lib/auth/dal.ts` pada setiap layout, page, server action, dan route handler.
 */
export async function proxy(request: NextRequest) {
  const session = await decryptSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return NextResponse.redirect(new URL("/login", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/onboarding/:path*"],
};
