import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/wallet/route";
import { POST as notify } from "@/app/api/webhooks/wallet/route";
import { paymentDecision, usdCents } from "@/lib/wallet";

const client = vi.hoisted(() => ({
  saved: vi.fn(), spent: vi.fn(), getCustomer: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn(),
  create: vi.fn(), settings: vi.fn(), findUniqueOrThrow: vi.fn(), aggregate: vi.fn(), findMany: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { customerProfile: { findUnique: async () => null }, order: { findMany: client.saved }, walletDeposit: client, walletSpinPayment: { aggregate: client.spent, findMany: vi.fn(async () => []) }, settings: { findUnique: client.settings },
    $transaction: (queries: Promise<unknown>[]) => Promise.all(queries) },
}));
vi.mock("@/lib/googleAuth", () => ({
  noStore: { "Cache-Control": "private, no-store" }, getCustomer: client.getCustomer,
  googleConfig: () => ({ origin: "https://akumatopup.com", sessionCookie: "customer" }),
}));

const site = "https://akumatopup.com";
const identity = { sub: "a", name: "Ana", email: "ana@example.com" };
const pending = {
  id: "809cad8b-dbcc-4a0f-a12a-d4de3cd675de", customerId: "a", paymentRef: "234567",
  amountCents: 125, status: "PENDING", expiresAt: new Date(Date.now() + 600000),
  createdAt: new Date(), checkoutUrl: "https://khqrpay.site/pay/234567", qrString: "qr",
};
const paid = { paid: true, status: "PAID", currency: "USD", amount: "1.25", transactionId: pending.paymentRef };
const request = (body?: unknown, origin = site) => new NextRequest(site + "/api/wallet", {
  method: body ? "POST" : "GET", headers: { origin }, body: JSON.stringify(body),
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("KHQRPAY_API_KEY", "local-mock");
  vi.stubEnv("KHQRPAY_WEBHOOK_SECRET", "");
  vi.stubEnv("PAYMENT_SIMULATION_MODE", "false");
  vi.stubGlobal("fetch", vi.fn());
  client.getCustomer.mockResolvedValue(identity);
  client.settings.mockResolvedValue({ paymentsEnabled: true, paymentProvider: "khqrpay" });
  client.spent.mockResolvedValue({ _sum: { amountCents: null } });
  client.aggregate.mockResolvedValue({ _sum: { amountCents: null } });
  client.findMany.mockResolvedValue([]);
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("Wallet", () => {
  it("converts decimal dollars exactly and rejects unsupported amounts", () => {
    expect(usdCents("1.1")).toBe(110);
    expect(usdCents("1.2500")).toBe(125);
    expect(usdCents("10000")).toBe(1000000);
    for (const amount of ["0", "-1", "0.001", "1.251", "1e2", "10000.01", "NaN"]) {
      expect(usdCents(amount)).toBeNull();
    }
  });

  it("credits only the expected payment ID, amount, currency and paid status", () => {
    expect(paymentDecision(pending, paid)).toBe("PAID");
    for (const change of [{ amount: "1.24" }, { amount: "1.26" }, { currency: "KHR" },
      { transactionId: "other" }, { paid: false }, { status: "PENDING" }, { status: "UNDERPAID" }]) {
      expect(paymentDecision(pending, { ...paid, ...change })).not.toBe("PAID");
    }
    expect(paymentDecision(pending, null)).toBeNull();
  });

  it("subtracts only this customer's payments from verified deposits", async () => {
    client.aggregate.mockResolvedValue({ _sum: { amountCents: 125 } });
    client.spent.mockResolvedValue({ _sum: { amountCents: 45 } });
    expect(await (await GET(request())).json()).toMatchObject({ balanceCents: 80 });
    expect(client.spent).toHaveBeenCalledWith(expect.objectContaining({ where: { customerId: "a" } }));
  });

  it("lists only paid, recoverable spins owned by the session", async () => {
    vi.stubEnv("ORDER_LOOKUP_SECRET", "test-only");
    client.saved.mockResolvedValue([{ orderNumber: "FF1", playerUid: "1234", spinTransaction: null }]);
    const req = new NextRequest(site + "/api/wallet?spins=1&customerId=other");
    const response = await GET(req);
    expect(await response.json()).toMatchObject({ spins: [{ orderNumber: "FF1", spun: false, token: expect.any(String) }] });
    expect(client.saved).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        customerId: "a", isRandomSpin: true, status: { in: ["PAID", "PROCESSING", "DELIVERED"] },
        OR: [{ spinTransaction: null }, { spinTransaction: { status: { in: ["PENDING", "SPUN"] } } }],
      }),
    }));
    client.getCustomer.mockResolvedValue(null);
    expect((await GET(req)).status).toBe(401);
    expect(client.saved).toHaveBeenCalledTimes(1);
  });

  it("limits reads to the signed-in subject and rejects guest reads", async () => {
    const res = await GET(request());
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(await res.json()).toMatchObject({ balanceCents: 0, user: { username: "ana" } });
    expect(client.aggregate).toHaveBeenCalledWith(expect.objectContaining({ where: { customerId: "a", status: "PAID" } }));
    client.getCustomer.mockResolvedValue(null);
    expect((await GET(request())).status).toBe(401);
  });

  it("rejects cross-origin writes, extra fields and other users' deposits", async () => {
    const body = { action: "deposit", amount: "1.25" };
    expect((await POST(request(body, "https://example.org"))).status).toBe(403);
    expect((await POST(request({ ...body, customerId: "b" }))).status).toBe(400);
    expect((await POST(request({ action: "check", id: pending.id }))).status).toBe(404);
    expect(client.findFirst).toHaveBeenCalledWith({ where: { customerId: "a", id: pending.id } });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("creates a pending KHQR with a dedicated callback and no initial credit", async () => {
    vi.mocked(fetch).mockResolvedValue(Response.json({
      ok: true, amount: 1.25, id: 234567, checkout_url: pending.checkoutUrl, expires_at: pending.expiresAt,
    }));
    client.create.mockResolvedValue(pending);
    const res = await POST(request({ action: "deposit", amount: "1.25" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ balanceCents: 0, deposit: { status: "PENDING" } });
    expect(JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body))).toEqual({
      amount: 1.25, webhook: site + "/api/webhooks/wallet",
    });
    expect(client.create.mock.calls[0][0].data).toMatchObject({ amountCents: 125, customerId: "a", paymentRef: "234567" });
  });

  it("does not start a deposit if payments are disabled", async () => {
    client.settings.mockResolvedValue({ paymentsEnabled: false, paymentProvider: "khqrpay" });
    expect((await POST(request({ action: "deposit", amount: "5" }))).status).toBe(503);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not credit from a webhook claim when the gateway still reports pending", async () => {
    client.findUnique.mockResolvedValue(pending);
    client.findUniqueOrThrow.mockResolvedValue(pending);
    vi.mocked(fetch).mockResolvedValue(Response.json({ ok: true, payment: { id: 234567, status: "Pending" } }));
    const res = await notify(request({ id: 234567, status: "Paid" }));
    expect(res.status).toBe(503);
    expect(client.updateMany).not.toHaveBeenCalled();
  });

  it("verifies a paid deposit and ignores duplicate delivery", async () => {
    const complete = { ...pending, status: "PAID", paidAt: new Date() };
    client.findUnique.mockResolvedValueOnce(pending).mockResolvedValueOnce(complete);
    client.findUniqueOrThrow.mockResolvedValue(complete);
    vi.mocked(fetch).mockResolvedValue(Response.json({ ok: true, payment: { id: 234567, status: "Paid", amount: 1.25, currency: "USD" } }));
    for (let i = 0; i < 2; i++) expect((await notify(request({ id: 234567, status: "Paid" }))).status).toBe(200);
    expect(client.updateMany).toHaveBeenCalledTimes(1);
    expect(client.updateMany.mock.calls[0][0].where).toEqual({ id: pending.id, status: { not: "PAID" } });
  });
});
