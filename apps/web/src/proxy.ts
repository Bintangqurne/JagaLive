import { NextResponse, type NextRequest } from "next/server";

import { decryptSession, SESSION_COOKIE } from "@/lib/auth/session-core";

/**
 * Pemeriksaan optimis (hanya membaca cookie, tanpa database) agar pengunjung tanpa sesi
 * tidak sempat memuat halaman terproteksi. Otorisasi yang sebenarnya ada di DAL
 * (`lib/auth/dal.ts`) pada setiap page, server action, dan route handler.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = await decryptSession(request.cookies.get(SESSION_COOKIE)?.value);

  if (!session) return NextResponse.redirect(new URL("/login", request.url));

  if (pathname.startsWith("/admin") && session.role !== "ADMIN") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }
  if (session.role === "ADMIN" && (pathname.startsWith("/dashboard") || pathname.startsWith("/onboarding"))) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/onboarding/:path*"],
};
