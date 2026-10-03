import { prisma } from "@jagalive/db";

// Cek cepat koneksi database: GET /api/health
export async function GET() {
  try {
    const plans = await prisma.plan.count();
    return Response.json({ ok: true, plans });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
