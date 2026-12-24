import { beforeEach, describe, expect, it, vi } from "vitest";
import { buyWalletSpin, WalletPaymentError } from "./walletSpin";

const db = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  order: { create: vi.fn() },
  walletSpinPayment: { findUnique: vi.fn(), create: vi.fn() },
  randomSpinTransaction: { create: vi.fn() },
}));
const balance = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: (run: (tx: typeof db) => unknown) => run(db) },
}));
vi.mock("@/lib/wallet", () => ({ walletBalance: balance }));

const data = {
  gameId: "game", orderNumber: "spin1", productId: "product", randomPackageId: "pack",
  isRandomSpin: true, playerUid: "12345678", amountUsd: 0.45, paymentMethod: "WALLET",
};
const buy = (cents = 45) => buyWalletSpin("customer", "attempt", cents, data);

describe("wallet-funded Free Fire spins", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    balance.mockResolvedValue(45);
    db.order.create.mockImplementation(({ data }) => ({ ...data, id: "order" }));
  });

  it("rejects a changed quote and an insufficient balance before creating an order", async () => {
    await expect(buy(44)).rejects.toThrow(WalletPaymentError);
    balance.mockResolvedValue(44);
    await expect(buy()).rejects.toThrow(WalletPaymentError);
    expect(db.order.create).not.toHaveBeenCalled();
    expect(db.walletSpinPayment.create).not.toHaveBeenCalled();
    expect(db.randomSpinTransaction.create).not.toHaveBeenCalled();
  });

  it("debits the signed-in customer and creates one paid order with one spin", async () => {
    const result = await buy();
    expect(result.order).toMatchObject({ status: "PAID", paidAt: expect.any(Date), paymentProvider: "wallet" });
    expect(balance).toHaveBeenCalledWith(db, "customer");
    expect(db.walletSpinPayment.create).toHaveBeenCalledWith({
      data: { orderId: "order", customerId: "customer", amountCents: 45, requestId: "attempt" },
    });
    expect(db.randomSpinTransaction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ orderId: "order", packageId: "pack", playerUid: data.playerUid }),
    });
  });

  it("returns the paid order on retry and refuses reuse for another player", async () => {
    balance.mockResolvedValue(0);
    db.walletSpinPayment.findUnique.mockResolvedValue({ order: data, amountCents: 45 });
    expect((await buy()).replay).toBe(true);
    await expect(buyWalletSpin("customer", "attempt", 45, { ...data, playerUid: "23456789" }))
      .rejects.toThrow(WalletPaymentError);
    expect(db.order.create).not.toHaveBeenCalled();
    expect(db.walletSpinPayment.create).not.toHaveBeenCalled();
  });
});
