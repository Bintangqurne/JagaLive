import { prisma } from "@jagalive/db";

import { getAuthState } from "@/lib/auth/dal";
import { getEntitlements } from "@/lib/billing/entitlements";
import { buildLogsCsv } from "@/lib/dashboard/analytics-core";

export const dynamic = "force-dynamic";

const MAX_ROWS = 10_000;

/** Ekspor log moderasi milik kreator sebagai CSV. Hanya untuk paket dengan analitik; hormati masa simpan log. */
export async function GET(request: Request) {
  const { user } = await getAuthState();
  if (!user || user.role !== "CREATOR" || !user.onboardingCompletedAt) return new Response("Tidak diizinkan", { status: 401 });

  const entitlements = await getEntitlements(user.id);
  if (!entitlements.analytics) return new Response(`Ekspor CSV tidak termasuk paket ${entitlements.planName}.`, { status: 403 });

  const sessionParam = new URL(request.url).searchParams.get("session");
  const sessionId = sessionParam && sessionParam.length <= 64 ? sessionParam : undefined;

  const logs = await prisma.moderationLog.findMany({
    where: {
      session: { channel: { userId: user.id } },
      createdAt: { gte: entitlements.retentionCutoff },
      ...(sessionId ? { sessionId } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: MAX_ROWS,
    include: { session: { select: { title: true } } },
  });

  const csv = buildLogsCsv(
    logs.map((l) => ({
      createdAt: l.createdAt,
      sessionTitle: l.session.title ?? "Sesi live",
      authorName: l.authorName,
      message: l.message,
      layer: l.detectionLayer,
      rule: l.matchedRule,
      score: l.score,
      action: l.action,
      undone: l.undone,
      fpStatus: l.fpStatus,
    })),
  );

  const stamp = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="log-moderasi-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
