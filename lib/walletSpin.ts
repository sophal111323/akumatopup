import type { Order, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { walletBalance } from "@/lib/wallet";
import { consumeCouponInTransaction, recordPendingCouponUsage } from "@/lib/coupon";

export class WalletPaymentError extends Error {}

export async function buyWalletSpin(
  customerId: string,
  requestId: string,
  expectedAmountCents: number,
  data: Prisma.OrderUncheckedCreateInput,
): Promise<{ order: Order; replay: boolean }> {
  const amountCents = Math.round(data.amountUsd * 100);
  const packageId = data.randomPackageId;
  if (!data.isRandomSpin || !packageId || amountCents < 1 || amountCents !== expectedAmountCents) {
    throw new WalletPaymentError("តម្លៃបានផ្លាស់ប្ដូរ។ សូមផ្ទុកទំព័រឡើងវិញ។");
  }

  return prisma.$transaction(async (tx) => {
    // Serialize debits for this customer. READ COMMITTED sees the previous holder's commit.
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${customerId}, 512))`;
    const previous = await tx.walletSpinPayment.findUnique({
      where: { customerId_requestId: { customerId, requestId } }, include: { order: true },
    });
    if (previous) {
      if (previous.amountCents !== amountCents || previous.order.randomPackageId !== packageId ||
          previous.order.playerUid !== data.playerUid || previous.order.gameId !== data.gameId) {
        throw new WalletPaymentError("សំណើទូទាត់នេះត្រូវបានប្រើរួចហើយ។");
      }
      return { order: previous.order, replay: true };
    }
    if (await walletBalance(tx, customerId) < amountCents) {
      throw new WalletPaymentError("សមតុល្យ Wallet មិនគ្រប់គ្រាន់។ សូមដាក់ប្រាក់បន្ថែម ឬជ្រើស KHQR។");
    }

    const order = await tx.order.create({
      data: { ...data, customerId, paymentMethod: "WALLET", paymentProvider: "wallet", status: "PAID", paidAt: new Date() },
    });
    if (order.promoCodeId) {
      const promoCodeId = order.promoCodeId;
      await tx.$queryRaw`SELECT id FROM "PromoCode" WHERE id = ${promoCodeId} FOR UPDATE`;
      const userIdentifier = order.playerUid.trim().toLowerCase();
      const claim = await tx.couponUsage.findFirst({
        where: { promoCodeId, userIdentifier, orderId: null, status: "PENDING" },
        orderBy: { createdAt: "desc" },
      });
      if (claim) {
        const attached = await tx.couponUsage.updateMany({
          where: { id: claim.id, orderId: null }, data: { orderId: order.id, discountUsd: order.discountUsd },
        });
        if (!attached.count) throw new WalletPaymentError("កូដនេះត្រូវបានប្រើរួចហើយ។");
      } else {
        await recordPendingCouponUsage(tx, { promoCodeId, orderId: order.id, playerUid: order.playerUid, discountUsd: order.discountUsd });
      }
      if (!(await consumeCouponInTransaction(tx, order.id)).consumed) {
        throw new WalletPaymentError("កូដបញ្ចុះតម្លៃនេះមិនអាចប្រើបានទៀតទេ។");
      }
    }
    await tx.walletSpinPayment.create({ data: { orderId: order.id, customerId, requestId, amountCents } });
    await tx.randomSpinTransaction.create({ data: {
      orderId: order.id, orderNumber: order.orderNumber, gameId: order.gameId, packageId,
      playerUid: order.playerUid, playerNickname: order.playerNickname, serverId: order.serverId,
    } });
    return { order, replay: false };
  }, { isolationLevel: "ReadCommitted" });
}
