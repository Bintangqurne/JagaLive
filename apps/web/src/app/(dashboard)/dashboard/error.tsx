"use client";

import { SegmentError } from "@/components/dashboard/segment-error";

export default function DashboardError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <SegmentError {...props} homeHref="/dashboard" homeLabel="Ke ringkasan" />;
}
