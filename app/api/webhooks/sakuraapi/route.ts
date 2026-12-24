// app/api/webhooks/sakuraapi/route.ts
//
// SakuraAPI (https://sakuraapi.lol) Webhook Handler.
//
// Receives delivery status callbacks from SakuraAPI:
// POST /api/webhooks/sakuraapi
//
// Payload:
// {
//   "event": "order.success",
//   "order_id": "...",
//   "reseller_order_id": "...",
//   "status": "SUCCESS" | "FAILED",
//   "player_id": "....",
//   "product": "...",
//   "amount": "..."
// }

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { notifyTelegram, escapeHtml } from "@/lib/telegram";
import { publicRateLimit } from "@/lib/apiSecurity";
import { consumeOrderCouponAtomically } from "@/lib/coupon";
import { extractRedeemCodeFromResponse } from "@/lib/redeem";
import {
  updateOrderDeliveryTelegramAlert,
  updateSpinOrderTelegramAlert,
} from "@/lib/telegram-order-notification";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function cleanEnv(value?: string): string {
  return (value || "").trim().replace(/^['"]|['"]$/g, "");
}

export async function POST(req: NextRequest) {
  const limited = publicRateLimit(req, "webhook-sakuraapi", {
    limit: 120,
    windowMs: 60_000,
  });
  if (limited) return limited;

  // Optional webhook secret check: only verify if a token was actually provided
  const webhookSecret = cleanEnv(process.env.SAKURA_WEBHOOK_SECRET);
  if (webhookSecret) {
    const authHeader = req.headers.get("authorization") || "";
    const apiKeyHeader = req.headers.get("x-api-key") || req.headers.get("x-sakura-token") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim() || apiKeyHeader.trim();

    if (token && token !== webhookSecret) {
      console.warn("[sakuraapi-webhook] Invalid secret token");
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
  }

  const rawBody = await req.text();
  let payload: any = null;

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  if (!payload || typeof payload !== "object") {
    return NextResponse.json({ ok: false, error: "Empty payload" }, { status: 400 });
  }

  console.log("[sakuraapi-webhook] Received payload:", payload);

  const dataObj = payload.data || payload;
  const rawResellerOrderId =
    dataObj.reseller_order_id ||
    payload.reseller_order_id ||
    dataObj.orderReference ||
    payload.orderReference;
  const resellerOrderId = rawResellerOrderId ? String(rawResellerOrderId).trim() : null;
  const cleanResellerOrderId = resellerOrderId ? resellerOrderId.replace(/-SPIN$/i, "").trim() : null;

  const orderId = String(
    dataObj.order_id ||
    payload.order_id ||
    dataObj.orderId ||
    payload.orderId ||
    dataObj.id ||
    payload.id ||
    ""
  );
  const rawStatus = String(
    dataObj.status ||
    payload.status ||
    payload.event ||
    dataObj.event ||
    ""
  ).toUpperCase();

  // Find target order using reseller_order_id (internal order number) or provider ref
  const order = await prisma.order.findFirst({
    where: {
      OR: [
        ...(resellerOrderId ? [{ orderNumber: resellerOrderId }] : []),
        ...(cleanResellerOrderId ? [{ orderNumber: cleanResellerOrderId }] : []),
        ...(orderId ? [{ topupProviderRef: orderId }, { orderNumber: orderId }] : []),
      ],
    },
    include: { game: true, product: true },
  });

  if (!order) {
    console.warn(`[sakuraapi-webhook] Order not found for reseller_order_id=${resellerOrderId}, order_id=${orderId}`);
    return NextResponse.json(
      { ok: true, message: "Order not found or already processed" },
      { status: 200 }
    );
  }

  const isSuccess = rawStatus.includes("SUCCESS") || rawStatus === "COMPLETED";
  const isFailed = rawStatus.includes("FAILED") || rawStatus === "ERROR";

  if (isSuccess) {
    if (order.status !== "DELIVERED") {
      const extractedCode = extractRedeemCodeFromResponse(payload) || extractRedeemCodeFromResponse(dataObj);
      const deliveryNote = extractedCode
        ? `Redeem Code: ${extractedCode}`
        : `Auto-delivered via SakuraAPI Webhook. Ref: ${orderId || resellerOrderId}`;

      await prisma.order.update({
        where: { id: order.id },
        data: {
          status: "DELIVERED",
          deliveredAt: new Date(),
          deliveryNote,
          failureReason: null,
          topupStatus: "success",
          topupProvider: "sakuraapi",
          topupProviderRef: orderId || order.topupProviderRef || resellerOrderId,
          supplierResponse: rawBody,
        },
      });

      await consumeOrderCouponAtomically(order.id);

      if (order.isRandomSpin) {
        await updateSpinOrderTelegramAlert(order.orderNumber, "COMPLETED", {
          at: new Date(),
        }).catch(() => {});
      } else {
        await updateOrderDeliveryTelegramAlert(order.orderNumber, "DELIVERED", {
          at: new Date(),
        }).catch(() => {});
      }
    }
  } else if (isFailed) {
    await prisma.order.update({
      where: { id: order.id },
      data: {
        topupStatus: "failed",
        failureReason: payload.message || payload.error || "SakuraAPI reported order failure",
        supplierResponse: rawBody,
        ...(order.status === "PROCESSING" ? { status: "PAID" } : {}),
      },
    });

    if (order.isRandomSpin) {
      await updateSpinOrderTelegramAlert(order.orderNumber, "FAILED", {
        error: payload.message || payload.error || "SakuraAPI reported order failure",
        at: new Date(),
      }).catch(() => {});
    } else {
      await updateOrderDeliveryTelegramAlert(order.orderNumber, "FAILED", {
        error: payload.message || payload.error || "SakuraAPI reported order failure",
        at: new Date(),
      }).catch(() => {});
    }
  } else {
    // In-progress or pending
    await prisma.order.update({
      where: { id: order.id },
      data: {
        topupStatus: "pending",
        supplierResponse: rawBody,
      },
    });
  }

  return NextResponse.json({ ok: true, received: true });
}
