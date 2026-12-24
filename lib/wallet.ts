import { generateOrderToken } from "@/lib/orderToken";
import type { Prisma, WalletDeposit } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { assertRealKhqrpayConfig } from "@/lib/payment-validation";
import { fetchKhqrpayStatus, initiateKhqrpayPayment } from "@/lib/payment/providers/khqrpay";
import type { PaymentStatusResult } from "@/lib/payment/types";

export function usdCents(value: string) {
  const match = /^(\d{1,5})(?:\.(\d{1,2})0*)?$/.exec(value);
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0"));
  return cents >= 1 && cents <= 1_000_000 ? cents : null;
}

type Check = Pick<WalletDeposit, "amountCents" | "paymentRef">;
export function paymentDecision(row: Check, remote: PaymentStatusResult | null) {
  if (!remote || remote.transactionId !== row.paymentRef) return null;
  if (remote.status === "UNDERPAID") return "REVIEW";
  if (remote.status === "FAILED" || remote.status === "EXPIRED") return remote.status;
  if (remote.status !== "PAID" || !remote.paid) return "PENDING";
  return remote.currency === "USD" && usdCents(remote.amount ?? "") === row.amountCents
    ? "PAID" : "REVIEW";
}

// No caller can directly set a balance. Each unique KHQR payment is counted once.
export async function reconcileDeposit(row: WalletDeposit) {
  if (row.status === "PAID") return row;
  const result = paymentDecision(row, await fetchKhqrpayStatus(row.paymentRef));
  if (!result) throw new Error("Cannot verify KHQR status");
  if (result !== "PENDING" && result !== row.status) {
    await prisma.walletDeposit.updateMany({
      where: { id: row.id, status: result === "PAID" ? { not: "PAID" } : "PENDING" },
      data: { status: result, paidAt: result === "PAID" ? new Date() : null },
    });
  }
  return prisma.walletDeposit.findUniqueOrThrow({ where: { id: row.id } });
}

export async function createDeposit(customerId: string, amountCents: number, origin: string) {
  const config = await prisma.settings.findUnique({
    where: { id: 1 }, select: { maintenanceMode: true, paymentsEnabled: true, paymentProvider: true },
  });
  if (!config?.paymentsEnabled || config.maintenanceMode || config.paymentProvider !== "khqrpay" ||
      process.env.PAYMENT_SIMULATION_MODE?.trim().toLowerCase() === "true") return null;
  assertRealKhqrpayConfig();
  const existing = await prisma.walletDeposit.findFirst({
    where: { customerId, amountCents, status: "PENDING", expiresAt: { gt: new Date(Date.now() + 15000) } },
    orderBy: { createdAt: "desc" },
  });
  if (existing) {
    const checked = await reconcileDeposit(existing);
    if (checked.status !== "EXPIRED" && checked.status !== "FAILED") return checked;
  }
  const id = crypto.randomUUID();
  const payment = await initiateKhqrpayPayment({
    orderNumber: id, amountUsd: amountCents / 100, currency: "USD", method: "KHQRPAY",
    callbackUrl: origin.startsWith("https://") ? origin + "/api/webhooks/wallet" : "",
    returnUrl: origin + "/profile", cancelUrl: origin + "/profile",
  });
  const checkout = new URL(payment.redirectUrl);
  const gateway = new URL(process.env.KHQRPAY_BASE_URL || "https://khqrpay.site");
  if (checkout.protocol !== "https:" || checkout.origin !== gateway.origin ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(payment.paymentRef) ||
      ["undefined", "null"].includes(payment.paymentRef) || !(payment.expiresAt.getTime() > Date.now())) {
    throw new Error("Invalid KHQR payment");
  }
  return prisma.walletDeposit.create({
    data: {
      id, customerId, amountCents, paymentRef: payment.paymentRef, checkoutUrl: checkout.href,
      qrString: payment.qrString || null, expiresAt: payment.expiresAt,
    },
  });
}

export function depositView(row: WalletDeposit) {
  const { id, amountCents, status, createdAt, expiresAt, paidAt } = row;
  const active = status === "PENDING" && expiresAt.getTime() > Date.now();
  return {
    id, amountCents, status, createdAt, expiresAt, paidAt,
    checkoutUrl: active ? row.checkoutUrl : null,
    qrString: active ? row.qrString : null,
  };
}

function totals(db: Prisma.TransactionClient, customerId: string) {
  return [
    db.walletDeposit.aggregate({ where: { customerId, status: "PAID" }, _sum: { amountCents: true } }),
    db.walletSpinPayment.aggregate({ where: { customerId }, _sum: { amountCents: true } }),
  ] as const;
}

type Total = { _sum: { amountCents: number | null } };
function net(credits: Total, debits: Total) {
  return (credits._sum.amountCents ?? 0) - (debits._sum.amountCents ?? 0);
}

export async function walletBalance(tx: Prisma.TransactionClient, customerId: string) {
  const [credits, debits] = await Promise.all(totals(tx, customerId));
  return net(credits, debits);
}

export async function walletTotal(customerId: string) {
  return prisma.$transaction(tx => walletBalance(tx, customerId), { isolationLevel: "RepeatableRead" });
}

export async function walletSnapshot(customerId: string) {
  const [credits, debits, recent, purchases] = await prisma.$transaction([
    ...totals(prisma, customerId),
    prisma.walletDeposit.findMany({ where: { customerId }, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.walletSpinPayment.findMany({
      where: { customerId }, orderBy: { createdAt: "desc" }, take: 20,
      select: { amountCents: true, order: { select: { orderNumber: true, playerUid: true } } },
    }),
  ], { isolationLevel: "RepeatableRead" });
  const spins = purchases.map(({ amountCents, order }) => ({
    amountCents, ...order, token: generateOrderToken(order.orderNumber),
  }));
  return { balanceCents: net(credits, debits), deposits: recent.map(depositView), spins };
}

// Payment confirmation can precede the fulfillment worker creating the spin row.
export async function savedSpins(customerId: string) {
  const orders = await prisma.order.findMany({
    where: {
      customerId, isRandomSpin: true, game: { slug: "freefire-lucky" },
      status: { in: ["PAID", "PROCESSING", "DELIVERED"] },
      OR: [
        { spinTransaction: null },
        { spinTransaction: { status: { in: ["PENDING", "SPUN"] } } },
      ],
    },
    select: {
      orderNumber: true, playerUid: true, randomPackageId: true, randomPackage: { select: { name: true } },
      spinTransaction: { select: { status: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return orders.map(order => ({
    orderNumber: order.orderNumber, playerUid: order.playerUid,
    packageId: order.randomPackageId, name: order.randomPackage?.name ?? "Free Fire",
    spun: order.spinTransaction?.status === "SPUN",
    token: generateOrderToken(order.orderNumber),
  }));
}
