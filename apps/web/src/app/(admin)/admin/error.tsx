"use client";

import { SegmentError } from "@/components/dashboard/segment-error";

export default function AdminError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <SegmentError {...props} homeHref="/admin" homeLabel="Ke ringkasan" />;
}
