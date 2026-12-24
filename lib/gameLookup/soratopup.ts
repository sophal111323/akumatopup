/**
 * lib/gameLookup/soratopup.ts
 *
 * SoraTopup Game ID Validation & Player Lookup Provider
 * Base URL: https://check-id.soratopup.com
 *
 * Endpoints:
 * - Free Fire: POST /api/v1/ff/check { uid }
 * - Mobile Legends: POST /api/v1/mlbb/check { uid, zone }
 * - PUBG Mobile: POST /api/v1/pubgm/check { uid }
 * - Blood Strike: POST /api/v1/bloodstrike/check { uid }
 * - Magic Chess: POST /api/v1/magicchess/check { uid, zone }
 */

import dns from "node:dns";
import type { GameLookupResult, GameLookupConfig } from "./bay2game";

// Force IPv4 first so Node.js connections match the whitelisted IPv4 on SoraTopup
try {
  if (typeof dns.setDefaultResultOrder === "function") {
    dns.setDefaultResultOrder("ipv4first");
  }
} catch {
  // Ignore in environments where this isn't supported
}

const DEFAULT_BASE_URL = "https://check-id.soratopup.com";

function getSoraTopupBaseUrl(): string {
  const url = process.env.SORATOPUP_CHECKID_BASE_URL?.trim();
  return (url || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

function getSoraTopupApiKey(): string {
  const key = process.env.SORATOPUP_CHECKID_API_KEY?.trim();
  return key || "";
}

export interface SoraTopupCheckResponse {
  ok: boolean;
  game?: string;
  uid?: string;
  zone?: string;
  nickname?: string;
  region?: string | null;
  speed?: number;
  error?: string;
  message?: string;
}

/**
 * Mapping of internal game slugs to SoraTopup endpoints
 */
export const SORATOPUP_GAME_MAP: Record<
  string,
  { endpoint: string; needsServer: boolean; gameTitle: string }
> = {
  // Free Fire
  "free-fire": { endpoint: "ff", needsServer: false, gameTitle: "Garena Free Fire" },
  "ff-global": { endpoint: "ff", needsServer: false, gameTitle: "Garena Free Fire" },
  "freefire": { endpoint: "ff", needsServer: false, gameTitle: "Garena Free Fire" },
  "freefire-indo": { endpoint: "ff", needsServer: false, gameTitle: "Free Fire Indonesia" },
  "ff": { endpoint: "ff", needsServer: false, gameTitle: "Garena Free Fire" },

  // Mobile Legends: Bang Bang
  "mobile-legends": { endpoint: "mlbb", needsServer: true, gameTitle: "Mobile Legends: Bang Bang" },
  "mlbb": { endpoint: "mlbb", needsServer: true, gameTitle: "Mobile Legends: Bang Bang" },
  "ml": { endpoint: "mlbb", needsServer: true, gameTitle: "Mobile Legends: Bang Bang" },

  // PUBG Mobile
  "pubg-mobile": { endpoint: "pubgm", needsServer: false, gameTitle: "PUBG Mobile" },
  "pubgm": { endpoint: "pubgm", needsServer: false, gameTitle: "PUBG Mobile" },
  "pubgm-lite": { endpoint: "pubgm", needsServer: false, gameTitle: "PUBG Mobile Lite" },

  // Blood Strike
  "blood-strike": { endpoint: "bloodstrike", needsServer: false, gameTitle: "Blood Strike" },
  "bloodstrike": { endpoint: "bloodstrike", needsServer: false, gameTitle: "Blood Strike" },

  // Magic Chess
  "magic-chess": { endpoint: "magicchess", needsServer: true, gameTitle: "Magic Chess Go Go" },
  "magic-chess-go": { endpoint: "magicchess", needsServer: true, gameTitle: "Magic Chess Go Go" },
  "mcgg": { endpoint: "magicchess", needsServer: true, gameTitle: "Magic Chess Go Go" },

  // Honor of Kings
  "honor-of-king": { endpoint: "hok", needsServer: false, gameTitle: "Honor of Kings" },
  "honor-of-kings": { endpoint: "hok", needsServer: false, gameTitle: "Honor of Kings" },
  "hok": { endpoint: "hok", needsServer: false, gameTitle: "Honor of Kings" },
};

/**
 * Validates a Player ID and returns nickname and region using SoraTopup Check ID API
 */
export async function lookupSoraTopupNickname(
  gameSlug: string,
  uid: string,
  serverId?: string,
  timeoutMs = 8_000
): Promise<GameLookupResult> {
  const cleanSlug = (gameSlug || "").trim().toLowerCase();
  let cleanUid = (uid || "").trim();
  let cleanServerId = (serverId || "").trim();

  // If uid has (zone) embedded like "1473883595 (14309)", extract it
  const match = cleanUid.match(/^([^\s(]+)\s*\(([^)]+)\)$/);
  if (match) {
    cleanUid = match[1].trim();
    if (!cleanServerId) {
      cleanServerId = match[2].trim();
    }
  }

  const gameInfo = SORATOPUP_GAME_MAP[cleanSlug];
  if (!gameInfo) {
    return {
      success: false,
      username: null,
      error: "Unsupported game",
    };
  }

  if (gameInfo.needsServer && !cleanServerId) {
    return {
      success: false,
      username: null,
      error: "Server ID is required",
    };
  }

  const baseUrl = getSoraTopupBaseUrl();
  const apiKey = getSoraTopupApiKey();
  const targetUrl = `${baseUrl}/api/v1/${gameInfo.endpoint}/check`;

  const payload: Record<string, string> = { uid: cleanUid };
  if (gameInfo.needsServer) {
    payload.zone = cleanServerId;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(targetUrl, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Accept": "application/json",
        "User-Agent": "RoundMeow/1.0",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: controller.signal,
    });

    clearTimeout(timer);

    const data = (await res.json().catch(() => null)) as SoraTopupCheckResponse | null;

    if (res.ok && data?.ok && typeof data.nickname === "string" && data.nickname.trim().length > 0) {
      const username = data.nickname.trim();

      // If upstream echoes UID back instead of real nickname
      if (username.toLowerCase() === cleanUid.toLowerCase()) {
        return {
          success: false,
          username: null,
          error: "Player not found — check your ID",
        };
      }

      return {
        success: true,
        username,
        region: typeof data.region === "string" && data.region.trim() ? data.region.trim() : null,
        game: gameInfo.gameTitle,
      };
    }

    // Process error response
    if (res.status === 404 || data?.error === "not_found") {
      return {
        success: false,
        username: null,
        error: "Player not found — check your ID",
      };
    }

    if (data?.error === "invalid_zone") {
      return {
        success: false,
        username: null,
        error: "Server ID is required",
      };
    }

    if (res.status === 403 || data?.error === "ip_not_allowed") {
      console.error("[soratopup] IP whitelist issue:", data?.message || "ip_not_allowed");
      return {
        success: false,
        username: null,
        error: "ID checker authorization error",
      };
    }

    if (res.status === 503 || data?.error === "unavailable") {
      return {
        success: false,
        username: null,
        error: "Game check is currently unavailable",
      };
    }

    const fallbackMsg = data?.message || data?.error || `HTTP ${res.status}`;
    return {
      success: false,
      username: null,
      error: fallbackMsg,
    };
  } catch (err: unknown) {
    clearTimeout(timer);
    const isTimeout =
      err instanceof Error && (err.name === "AbortError" || err.message.includes("aborted"));
    return {
      success: false,
      username: null,
      error: isTimeout
        ? "ID check timed out. Please try again."
        : "Network error connecting to ID checker",
    };
  }
}
