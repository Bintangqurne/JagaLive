import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Klien Midtrans Snap (SANDBOX saja untuk sementara), tanpa SDK.
 *
 * - Kunci: MIDTRANS_SERVER_KEY (rahasia, hanya server) dan MIDTRANS_CLIENT_KEY (boleh ke browser untuk snap.js).
 * - Tanpa MIDTRANS_SERVER_KEY, `midtransConfig()` mengembalikan null dan aplikasi memakai SimulatedGateway.
 * - Produksi sengaja belum didukung: butuh pengajuan akun Midtrans. MIDTRANS_IS_PRODUCTION=true ditolak.
 * - URL bisa ditimpa lewat env (MIDTRANS_SNAP_URL, MIDTRANS_API_URL, MIDTRANS_SNAP_JS_URL) untuk pengujian dengan server tiruan.
 */

export interface MidtransConfig {
  serverKey: string;
  clientKey: string;
  snapUrl: string;
  apiUrl: string;
  snapJsUrl: string;
}

export class MidtransError extends Error {
  constructor(
    message: string,
    readonly code: "config" | "api" = "api",
  ) {
    super(message);
    this.name = "MidtransError";
  }
}

export function midtransConfig(env: Record<string, string | undefined> = process.env): MidtransConfig | null {
  const serverKey = env.MIDTRANS_SERVER_KEY?.trim();
  if (!serverKey) return null;
  if (env.MIDTRANS_IS_PRODUCTION === "true") {
    throw new MidtransError("Mode produksi Midtrans belum didukung. Gunakan kunci Sandbox dan MIDTRANS_IS_PRODUCTION=false.", "config");
  }
  const clientKey = env.MIDTRANS_CLIENT_KEY?.trim();
  if (!clientKey) throw new MidtransError("MIDTRANS_CLIENT_KEY belum diisi.", "config");
  return {
    serverKey,
    clientKey,
    snapUrl: env.MIDTRANS_SNAP_URL ?? "https://app.sandbox.midtrans.com/snap/v1/transactions",
    apiUrl: env.MIDTRANS_API_URL ?? "https://api.sandbox.midtrans.com/v2",
    snapJsUrl: env.MIDTRANS_SNAP_JS_URL ?? "https://app.sandbox.midtrans.com/snap/snap.js",
  };
}

/** Apakah kunci Midtrans diisi (tanpa memvalidasi). Dipakai UI untuk memilih mode tampilan. */
export function midtransConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.MIDTRANS_SERVER_KEY?.trim());
}

const authHeader = (config: MidtransConfig) => `Basic ${Buffer.from(`${config.serverKey}:`).toString("base64")}`;

export interface SnapRequest {
  orderId: string;
  amount: number;
  customer: { name: string; email?: string };
  item: { id: string; name: string };
  /** Halaman tujuan setelah pembayaran di halaman Midtrans (bukan popup). */
  finishUrl?: string;
  /** Batasi metode bayar di Snap (kode Midtrans, mis. "other_qris", "gopay"); kosong = semua metode aktif. */
  enabledPayments?: readonly string[];
}

export interface SnapResult {
  token: string;
  redirectUrl: string;
}

export async function createSnapTransaction(config: MidtransConfig, request: SnapRequest): Promise<SnapResult> {
  const response = await fetch(config.snapUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: authHeader(config) },
    body: JSON.stringify({
      transaction_details: { order_id: request.orderId, gross_amount: request.amount },
      customer_details: { first_name: request.customer.name.slice(0, 60), ...(request.customer.email ? { email: request.customer.email } : {}) },
      item_details: [{ id: request.item.id, price: request.amount, quantity: 1, name: request.item.name.slice(0, 50) }],
      ...(request.finishUrl ? { callbacks: { finish: request.finishUrl } } : {}),
      ...(request.enabledPayments?.length ? { enabled_payments: request.enabledPayments } : {}),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await response.json().catch(() => ({}))) as { token?: string; redirect_url?: string; error_messages?: string[] };
  if (!response.ok || !body.token) {
    throw new MidtransError(body.error_messages?.join(" ") || `Midtrans menolak permintaan (${response.status}).`);
  }
  return { token: body.token, redirectUrl: body.redirect_url ?? "" };
}

export interface MidtransStatus {
  orderId: string;
  /** settlement | capture | pending | deny | cancel | expire | failure | refund | ... */
  transactionStatus: string;
  fraudStatus?: string;
  paymentType?: string;
  grossAmount: number;
  statusCode: string;
}

interface RawStatus {
  order_id?: string;
  transaction_status?: string;
  fraud_status?: string;
  payment_type?: string;
  gross_amount?: string;
  status_code?: string;
  status_message?: string;
}

function parseStatus(raw: RawStatus): MidtransStatus {
  return {
    orderId: String(raw.order_id ?? ""),
    transactionStatus: String(raw.transaction_status ?? ""),
    fraudStatus: raw.fraud_status,
    paymentType: raw.payment_type,
    grossAmount: Math.round(Number(raw.gross_amount ?? 0)),
    statusCode: String(raw.status_code ?? ""),
  };
}

/** Status terbaru sebuah order dari Midtrans. Order yang belum pernah dibayar dijawab 404 → dianggap pending. */
export async function getTransactionStatus(config: MidtransConfig, orderId: string): Promise<MidtransStatus> {
  const response = await fetch(`${config.apiUrl}/${encodeURIComponent(orderId)}/status`, {
    headers: { Accept: "application/json", Authorization: authHeader(config) },
    signal: AbortSignal.timeout(15_000),
  });
  const raw = (await response.json().catch(() => ({}))) as RawStatus;
  if (String(raw.status_code) === "404") {
    return { orderId, transactionStatus: "pending", grossAmount: 0, statusCode: "404" };
  }
  if (!response.ok) throw new MidtransError(raw.status_message || `Gagal membaca status Midtrans (${response.status}).`);
  return parseStatus(raw);
}

export type PaymentOutcome = "PAID" | "PENDING" | "FAILED";

/** Petakan status Midtrans ke status internal. Kartu "capture" hanya lunas bila fraud_status "accept". */
export function mapStatus(transactionStatus: string, fraudStatus?: string): PaymentOutcome {
  switch (transactionStatus) {
    case "settlement":
      return "PAID";
    case "capture":
      return fraudStatus === undefined || fraudStatus === "accept" ? "PAID" : "PENDING";
    case "deny":
    case "cancel":
    case "expire":
    case "failure":
      return "FAILED";
    default:
      return "PENDING";
  }
}

/** Tanda tangan notifikasi: sha512(order_id + status_code + gross_amount + serverKey). */
export function notificationSignature(orderId: string, statusCode: string, grossAmount: string, serverKey: string): string {
  return createHash("sha512").update(`${orderId}${statusCode}${grossAmount}${serverKey}`).digest("hex");
}

export function verifyNotificationSignature(
  body: { order_id?: unknown; status_code?: unknown; gross_amount?: unknown; signature_key?: unknown },
  serverKey: string,
): boolean {
  const { order_id, status_code, gross_amount, signature_key } = body;
  if (typeof order_id !== "string" || typeof status_code !== "string" || typeof gross_amount !== "string" || typeof signature_key !== "string") {
    return false;
  }
  const expected = Buffer.from(notificationSignature(order_id, status_code, gross_amount, serverKey));
  const given = Buffer.from(signature_key);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
