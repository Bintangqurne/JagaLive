import { NextResponse } from "next/server";

import { midtransConfig, verifyNotificationSignature } from "@/lib/billing/midtrans";
import { settlePackageOrder } from "@/lib/billing/settle";

export const dynamic = "force-dynamic";

/**
 * Webhook notifikasi pembayaran Midtrans (isi "Payment Notification URL" di dashboard Sandbox).
 * Tidak memakai sesi: keabsahan dijamin tanda tangan SHA-512 dengan server key, dan status dibaca ULANG dari Midtrans
 * sebelum diterapkan, sehingga isi notifikasi saja tidak pernah cukup untuk melunasi order.
 * Di localhost endpoint ini tidak terjangkau; pembayaran tetap terkonfirmasi lewat `confirmPayment` dari browser.
 */
export async function POST(request: Request) {
  let config;
  try {
    config = midtransConfig();
  } catch {
    config = null;
  }
  if (!config) return NextResponse.json({ error: "Midtrans belum dikonfigurasi." }, { status: 503 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || !verifyNotificationSignature(body, config.serverKey)) {
    return NextResponse.json({ error: "Tanda tangan tidak valid." }, { status: 403 });
  }

  const orderId = String(body.order_id);
  const result = await settlePackageOrder(orderId);
  if ("error" in result) {
    // Order tak dikenal: jawab 200 agar Midtrans berhenti mengulang. Gangguan sementara: 500 agar dicoba lagi.
    if (result.error === "gateway") return NextResponse.json({ error: "Gagal memeriksa status." }, { status: 500 });
    return NextResponse.json({ ok: false, reason: result.error });
  }
  return NextResponse.json({ ok: true, outcome: result.outcome });
}
