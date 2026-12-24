import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getSupplier } from "@/lib/topup";
import { updateSpinOrderTelegramAlert } from "@/lib/telegram-order-notification";

const PAID_STATES = new Set(["PAID", "PROCESSING", "DELIVERED"]);

const globalForAutoSpin = globalThis as unknown as {
  __autoSpinTimers?: Map<string, ReturnType<typeof setTimeout>>;
};

const autoSpinTimers =
  globalForAutoSpin.__autoSpinTimers ??
  (globalForAutoSpin.__autoSpinTimers = new Map());

/**
 * Cryptographic weighted random selection across slots with positive probability.
 */
export function pickWeightedSlot<T extends { probability: number }>(slots: T[]): T {
  const validSlots = slots.filter((s) => s.probability > 0);
  if (validSlots.length === 0) {
    return slots[0];
  }

  const totalWeight = validSlots.reduce((sum, s) => sum + s.probability, 0);
  const randomFactor = crypto.randomInt(1, 10_000_001) / 10_000_000;
  const threshold = randomFactor * totalWeight;

  let cumulative = 0;
  for (const slot of validSlots) {
    cumulative += slot.probability;
    if (threshold <= cumulative) {
      return slot;
    }
  }

  return validSlots[validSlots.length - 1];
}

/**
 * Automatically spins and claims a PENDING Mystery Box order in the background
 * if the customer did not manually spin within the 30-second window.
 */
export async function executeAutoSpinAndClaim(orderNumber: string): Promise<void> {
  const order = await prisma.order.findUnique({
    where: { orderNumber },
    include: {
      game: true,
      randomPackage: {
        include: {
          slots: { orderBy: { sortOrder: "asc" } },
        },
      },
      spinTransaction: true,
    },
  });

  if (!order || !order.isRandomSpin || !order.randomPackage || order.game.slug === "freefire-lucky") return;
  if (!PAID_STATES.has(order.status)) return;

  const slots = order.randomPackage.slots;
  if (!slots || slots.length < 2) return;

  // Do nothing if user already spun or claimed on the frontend
  if (order.spinTransaction && order.spinTransaction.status !== "PENDING") {
    return;
  }

  const winningSlot = pickWeightedSlot(slots);

  await prisma.randomSpinTransaction.upsert({
    where: { orderId: order.id },
    create: {
      orderId: order.id,
      orderNumber: order.orderNumber,
      packageId: order.randomPackage.id,
      gameId: order.gameId,
      playerUid: order.playerUid,
      serverId: order.serverId,
      playerNickname: order.playerNickname,
      status: "PENDING",
    },
    update: {},
  });

  const spunAt = new Date();
  const spunLock = await prisma.randomSpinTransaction.updateMany({
    where: { orderId: order.id, status: "PENDING" },
    data: {
      status: "SPUN",
      winningSlotId: winningSlot.id,
      winningRewardAmount: winningSlot.rewardAmount,
      winningRewardLabel: winningSlot.label,
      winningSupplier: winningSlot.supplier || "sakuraapi",
      winningSupplierCode: winningSlot.supplierCode || null,
      spunAt,
    },
  });

  // Another request (e.g. user clicked Spin) won the race
  if (spunLock.count !== 1) return;

  const claimLock = await prisma.randomSpinTransaction.updateMany({
    where: { orderId: order.id, status: "SPUN" },
    data: { status: "CLAIMING" },
  });

  if (claimLock.count !== 1) return;

  const supplierName = winningSlot.supplier || "sakuraapi";
  const productCode = winningSlot.supplierCode || null;

  let fulfillmentRef = `SPIN-${order.orderNumber}`;
  let fulfillmentStatus = "COMPLETED";
  let deliveryNote = `Lucky Spin Won (Auto): ${winningSlot.label}`;

  const gameCode =
    order.game?.topupGameCode?.replace(/^\/+/, "") ||
    order.game?.slug ||
    undefined;
  const gameSlug = order.game?.slug || undefined;

  if (productCode && supplierName !== "manual") {
    try {
      const supplier = getSupplier(supplierName);
      const topupResult = await supplier.createOrder({
        orderReference: order.orderNumber,
        productCode,
        playerId: order.playerUid,
        serverId: order.serverId || undefined,
        gameCode,
        gameSlug,
      });

      const errorStr =
        typeof topupResult.error === "object"
          ? (topupResult.error as any)?.message || JSON.stringify(topupResult.error)
          : topupResult.error;

      if (topupResult.success) {
        fulfillmentRef = topupResult.transactionId || fulfillmentRef;
        const isPending = topupResult.status === "pending";
        fulfillmentStatus = isPending ? "PENDING_DELIVERY" : "COMPLETED";
        deliveryNote += ` (Supplier ${supplier.displayName} Ref: ${fulfillmentRef})`;
      } else {
        fulfillmentStatus = "FAILED";
        deliveryNote += ` (Upstream ${supplier.displayName} failed: ${errorStr || "Failed"})`;
      }
    } catch (err: any) {
      fulfillmentStatus = "FAILED";
      deliveryNote += ` (Supplier error: ${err?.message || "Connection failed"})`;
    }
  } else if (supplierName === "manual") {
    fulfillmentStatus = "MANUAL_DELIVERY_REQUIRED";
    deliveryNote += ` (Manual dispatch required by Admin)`;
  }

  const claimedAt = new Date();
  await prisma.randomSpinTransaction.update({
    where: { orderId: order.id },
    data: {
      status: "COMPLETED",
      claimedAt,
      fulfillmentRef,
      fulfillmentStatus,
      deliveryError: fulfillmentStatus === "FAILED" ? deliveryNote : null,
    },
  });

  const isImmediatelyDelivered = fulfillmentStatus === "COMPLETED";

  await prisma.order.update({
    where: { id: order.id },
    data: {
      status: isImmediatelyDelivered ? "DELIVERED" : "PROCESSING",
      deliveredAt: isImmediatelyDelivered ? claimedAt : null,
      deliveryNote,
      topupProvider: supplierName !== "manual" ? supplierName : null,
      topupProviderRef: fulfillmentRef,
      topupStatus: isImmediatelyDelivered
        ? "success"
        : fulfillmentStatus === "FAILED"
          ? "failed"
          : "pending",
    },
  });

  if (isImmediatelyDelivered) {
    await updateSpinOrderTelegramAlert(order.orderNumber, "COMPLETED", {
      at: claimedAt,
    }).catch(() => {});
  } else if (fulfillmentStatus === "FAILED") {
    await updateSpinOrderTelegramAlert(order.orderNumber, "FAILED", {
      error: deliveryNote,
      at: claimedAt,
    }).catch(() => {});
  } else {
    await updateSpinOrderTelegramAlert(order.orderNumber, "SPUN").catch(() => {});
  }
}

/**
 * Schedules background auto-spin & delivery after delayMs (default 30000ms).
 * Safe to call multiple times for the same orderNumber.
 */
export function scheduleAutoSpinAndClaim(orderNumber: string, delayMs = 30000): void {
  if (autoSpinTimers.has(orderNumber)) return;

  const timer = setTimeout(() => {
    autoSpinTimers.delete(orderNumber);
    executeAutoSpinAndClaim(orderNumber).catch((err) => {
      console.error(`[auto-spin] Background spin failed for ${orderNumber}:`, err);
    });
  }, delayMs);

  autoSpinTimers.set(orderNumber, timer);
}
