import { prisma } from "@jagalive/db";
import type { Metadata } from "next";

import { ComplaintPanel, type ComplaintRow } from "@/components/dashboard/complaint-panel";
import { PageHeader } from "@/components/dashboard/page-header";
import { requireOnboardedCreator } from "@/lib/auth/dal";
import { COMPLAINT_CATEGORIES, type ComplaintCategory } from "@/lib/complaints/schemas";

export const metadata: Metadata = { title: "Pengaduan" };

export default async function ComplaintsPage({ searchParams }: { searchParams: Promise<{ kategori?: string; link?: string }> }) {
  const user = await requireOnboardedCreator();
  const params = await searchParams;
  const initialCategory = COMPLAINT_CATEGORIES.includes(params.kategori as ComplaintCategory) ? (params.kategori as ComplaintCategory) : undefined;
  const initialLink = typeof params.link === "string" && /^https?:\/\//i.test(params.link) ? params.link.slice(0, 300) : undefined;

  const complaints = await prisma.complaint.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 30 });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Pengaduan" description="Ada yang salah atau tidak berjalan? Kirim ke tim JagaLive dan pantau balasannya di sini." />
      <ComplaintPanel
        initialCategory={initialCategory}
        initialLink={initialLink}
        rows={complaints.map(
          (c): ComplaintRow => ({
            id: c.id,
            category: c.category,
            subject: c.subject,
            message: c.message,
            link: c.link,
            status: c.status,
            adminReply: c.adminReply,
            createdAt: c.createdAt.toISOString(),
          }),
        )}
      />
    </div>
  );
}
