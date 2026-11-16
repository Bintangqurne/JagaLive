import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createSnapTransaction,
  getTransactionStatus,
  mapStatus,
  midtransConfig,
  MidtransError,
  notificationSignature,
  verifyNotificationSignature,
} from "./midtrans";

const CONFIG = { serverKey: "SB-Mid-server-test", clientKey: "SB-Mid-client-test", snapUrl: "http://mid/snap", apiUrl: "http://mid/v2", snapJsUrl: "http://mid/snap.js" };

afterEach(() => vi.unstubAllGlobals());

describe("midtransConfig", () => {
  it("null bila server key kosong (mode simulasi)", () => {
    expect(midtransConfig({})).toBeNull();
    expect(midtransConfig({ MIDTRANS_SERVER_KEY: "  " })).toBeNull();
  });

  it("wajib client key bila server key ada", () => {
    expect(() => midtransConfig({ MIDTRANS_SERVER_KEY: "k" })).toThrow(MidtransError);
  });

  it("menolak mode produksi", () => {
    expect(() => midtransConfig({ MIDTRANS_SERVER_KEY: "k", MIDTRANS_CLIENT_KEY: "c", MIDTRANS_IS_PRODUCTION: "true" })).toThrow(/produksi/i);
  });

  it("memakai URL sandbox bawaan dan bisa ditimpa env", () => {
    const base = midtransConfig({ MIDTRANS_SERVER_KEY: "k", MIDTRANS_CLIENT_KEY: "c" })!;
    expect(base.snapUrl).toContain("app.sandbox.midtrans.com");
    expect(base.apiUrl).toContain("api.sandbox.midtrans.com");
    const custom = midtransConfig({ MIDTRANS_SERVER_KEY: "k", MIDTRANS_CLIENT_KEY: "c", MIDTRANS_API_URL: "http://localhost:9999/v2" })!;
    expect(custom.apiUrl).toBe("http://localhost:9999/v2");
  });
});

describe("mapStatus", () => {
  it("settlement lunas; capture lunas hanya bila fraud accept", () => {
    expect(mapStatus("settlement")).toBe("PAID");
    expect(mapStatus("capture", "accept")).toBe("PAID");
    expect(mapStatus("capture", "challenge")).toBe("PENDING");
  });

  it("deny/cancel/expire/failure gagal; sisanya menunggu", () => {
    for (const s of ["deny", "cancel", "expire", "failure"]) expect(mapStatus(s)).toBe("FAILED");
    for (const s of ["pending", "authorize", ""]) expect(mapStatus(s)).toBe("PENDING");
  });
});

describe("verifyNotificationSignature", () => {
  const body = { order_id: "JL-20261116-ABCD", status_code: "200", gross_amount: "99000.00" };

  it("menerima tanda tangan yang benar", () => {
    const signature_key = notificationSignature(body.order_id, body.status_code, body.gross_amount, CONFIG.serverKey);
    expect(verifyNotificationSignature({ ...body, signature_key }, CONFIG.serverKey)).toBe(true);
  });

  it("menolak tanda tangan salah, kunci lain, atau isi yang diubah", () => {
    const signature_key = notificationSignature(body.order_id, body.status_code, body.gross_amount, CONFIG.serverKey);
    expect(verifyNotificationSignature({ ...body, signature_key: "salah" }, CONFIG.serverKey)).toBe(false);
    expect(verifyNotificationSignature({ ...body, signature_key }, "kunci-lain")).toBe(false);
    expect(verifyNotificationSignature({ ...body, gross_amount: "1.00", signature_key }, CONFIG.serverKey)).toBe(false);
  });

  it("menolak isi yang tidak lengkap atau bertipe salah", () => {
    expect(verifyNotificationSignature({}, CONFIG.serverKey)).toBe(false);
    expect(verifyNotificationSignature({ ...body, status_code: 200, signature_key: "x" }, CONFIG.serverKey)).toBe(false);
  });
});

describe("createSnapTransaction", () => {
  it("mengirim order dengan Basic auth dan mengembalikan token", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ token: "tok-1", redirect_url: "http://pay" }), { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await createSnapTransaction(CONFIG, { orderId: "JL-1", amount: 99000, customer: { name: "Raka", email: "r@x.test" }, item: { id: "p1", name: "JagaLive Pro" } });
    expect(result).toEqual({ token: "tok-1", redirectUrl: "http://pay" });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://mid/snap");
    expect((init.headers as Record<string, string>).Authorization).toBe(`Basic ${Buffer.from(`${CONFIG.serverKey}:`).toString("base64")}`);
    const sent = JSON.parse(String(init.body));
    expect(sent.transaction_details).toEqual({ order_id: "JL-1", gross_amount: 99000 });
  });

  it("melempar MidtransError berisi pesan dari Midtrans saat ditolak", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error_messages: ["order_id sudah dipakai"] }), { status: 400 })));
    await expect(createSnapTransaction(CONFIG, { orderId: "JL-1", amount: 1, customer: { name: "A" }, item: { id: "p", name: "n" } })).rejects.toThrow("order_id sudah dipakai");
  });
});

describe("getTransactionStatus", () => {
  it("membaca status dan jumlah", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ order_id: "JL-1", transaction_status: "settlement", payment_type: "qris", gross_amount: "99000.00", status_code: "200" }), { status: 200 })),
    );
    expect(await getTransactionStatus(CONFIG, "JL-1")).toMatchObject({ transactionStatus: "settlement", paymentType: "qris", grossAmount: 99000 });
  });

  it("order yang belum pernah dibayar (404) dianggap pending", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ status_code: "404", status_message: "Transaction doesn't exist." }), { status: 200 })));
    expect((await getTransactionStatus(CONFIG, "JL-1")).transactionStatus).toBe("pending");
  });
});
