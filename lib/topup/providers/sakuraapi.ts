// lib/topup/providers/sakuraapi.ts
//
// SakuraAPI (https://sakuraapi.lol) game top-up provider adapter.
//
// Endpoint to create order:
//   POST https://sakuraapi.lol/api/v1/orders
//   Headers:
//     Authorization: Bearer <API_KEY>
//     Content-Type: application/json
//   Body:
//     {
//       "game": "<game>",
//       "product": "<product>",
//       "player_id": "<player_id>",
//       "reseller_order_id": "<reseller_order_id>"
//     }
//
// Webhook from SakuraAPI:
//   POST /api/webhooks/sakuraapi
//   Body:
//     {
//       "event": "order.success",
//       "order_id": "...",
//       "reseller_order_id": "...",
//       "status": "SUCCESS" | "FAILED",
//       "player_id": "...",
//       "product": "...",
//       "amount": "..."
//     }

import type {
  TopupSupplier,
  TopUpResult,
  TopUpStatusResult,
} from "../types";
import { extractRedeemCodeFromResponse } from "@/lib/redeem";

function cleanEnv(value?: string): string {
  return (value || "").trim().replace(/^['"]|['"]$/g, "");
}

function getSakuraApiBaseUrl(): string {
  let url = cleanEnv(process.env.SAKURA_API_BASE_URL) || "https://sakuraapi.lol/api/v1";
  url = url.replace(/\/+$/, "");
  if (!url.endsWith("/api/v1") && !url.includes("/api/")) {
    url += "/api/v1";
  }
  return url;
}

export class SakuraApiConfigError extends Error {
  constructor() {
    super("SAKURA_API_KEY is not configured in .env. Set SAKURA_API_KEY to enable auto delivery.");
    this.name = "SakuraApiConfigError";
  }
}

export class SakuraApiSupplier implements TopupSupplier {
  readonly name = "sakuraapi" as const;
  readonly displayName = "SakuraAPI (sakuraapi.lol)";

  async createOrder(params: {
    productCode: string;
    playerId: string;
    serverId?: string;
    orderReference: string;
    gameCode?: string;
    gameSlug?: string;
  }): Promise<TopUpResult> {
    const apiKey = cleanEnv(process.env.SAKURA_API_KEY);
    if (!apiKey) {
      console.warn("[sakuraapi] SAKURA_API_KEY missing");
      return {
        success: false,
        error: "SAKURA_API_KEY is not configured in .env.",
      };
    }

    const baseUrl = getSakuraApiBaseUrl();
    const targetUrl = `${baseUrl}/orders`;

    const game = params.gameCode || params.gameSlug || "";

    // Clean player_id and server_id (Zone ID)
    let cleanPlayerId = String(params.playerId || "").trim();
    let cleanServerId = params.serverId ? String(params.serverId).trim() : undefined;

    // In case playerId contains zone in parentheses like "12345678 (1234)"
    const match = cleanPlayerId.match(/^([^\s(]+)\s*\(([^)]+)\)$/);
    if (match) {
      cleanPlayerId = match[1].trim();
      if (!cleanServerId) {
        cleanServerId = match[2].trim();
      }
    }

    const isRoblox = game.toLowerCase() === "roblox" || game.toLowerCase().includes("robux");

    const payload: Record<string, any> = {
      game: game,
      product: params.productCode,
      reseller_order_id: params.orderReference,
    };

    if (cleanPlayerId && !isRoblox && cleanPlayerId !== "ROBLOX-USER") {
      payload.player_id = cleanPlayerId;
    }

    if (cleanServerId && !isRoblox) {
      payload.server_id = cleanServerId;
    }

    try {
      console.log(`[sakuraapi] Submitting order #${params.orderReference} to ${targetUrl}`, payload);

      const res = await fetch(targetUrl, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(30000),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        console.warn(`[sakuraapi] order submission HTTP ${res.status}:`, data);
        const rawErr = data?.error || data?.message;
        const errMsg = typeof rawErr === "object"
          ? (rawErr?.message || JSON.stringify(rawErr))
          : (rawErr || `SakuraAPI returned HTTP ${res.status}`);
        return {
          success: false,
          error: errMsg,
          rawResponse: data,
        };
      }

      console.log(`[sakuraapi] order response:`, data);

      const respData = data?.data || data?.order || data;
      const statusRaw = String(respData?.status || data?.status || "PENDING").toUpperCase();
      const isSuccess = statusRaw === "SUCCESS" || statusRaw === "COMPLETED";
      const isFailed = statusRaw === "FAILED" || statusRaw === "ERROR" || Boolean(data?.error);

      const transactionId = String(
        respData?.order_id ||
        respData?.orderNumber ||
        respData?.orderId ||
        respData?.id ||
        data?.order_id ||
        data?.orderId ||
        params.orderReference
      );

      if (isFailed) {
        const rawFail = respData?.message || data?.message || data?.error || respData?.error;
        const failMsg = typeof rawFail === "object"
          ? (rawFail?.message || JSON.stringify(rawFail))
          : (rawFail || "Order rejected by SakuraAPI");
        return {
          success: false,
          status: "failed",
          error: failMsg,
          transactionId,
          rawResponse: data,
        };
      }

      const extractedRedeem = extractRedeemCodeFromResponse(data);

      return {
        success: true,
        status: isSuccess ? "completed" : "pending",
        transactionId,
        rawResponse: data,
        ...(extractedRedeem ? { redeemCode: extractedRedeem } : {}),
      };
    } catch (err: any) {
      console.error("[sakuraapi] createOrder error:", err);
      const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
      return {
        success: false,
        unknown: isTimeout,
        error: isTimeout ? "Network timeout connecting to SakuraAPI" : String(err?.message || err),
      };
    }
  }

  async checkOrder?(orderReferenceOrSupplierId: string): Promise<TopUpStatusResult> {
    const apiKey = cleanEnv(process.env.SAKURA_API_KEY);
    if (!apiKey) {
      return { found: false, status: "unknown", error: "SAKURA_API_KEY not configured" };
    }

    const baseUrl = getSakuraApiBaseUrl();
    try {
      const res = await fetch(`${baseUrl}/orders/${encodeURIComponent(orderReferenceOrSupplierId)}`, {
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!res.ok) {
        return { found: false, status: "unknown" };
      }

      const rawData = await res.json().catch(() => null);
      const data = rawData?.data || rawData;
      const statusRaw = String(data?.status || "PENDING").toUpperCase();

      if (statusRaw === "SUCCESS" || statusRaw === "COMPLETED") {
        return { found: true, status: "completed", rawResponse: rawData };
      }
      if (statusRaw === "FAILED") {
        return { found: true, status: "failed", rawResponse: rawData };
      }
      return { found: true, status: "processing", rawResponse: rawData };
    } catch {
      return { found: false, status: "unknown" };
    }
  }
}

export const sakuraapiSupplier = new SakuraApiSupplier();

