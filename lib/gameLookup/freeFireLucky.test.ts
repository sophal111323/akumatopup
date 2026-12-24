import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/lookup-uid/route";
import { getGameLookupConfig, lookupBay2GameNickname } from "./bay2game";

vi.mock("@/lib/rateLimit", () => ({ checkRateLimitMemory: () => true }));
vi.mock("@/lib/getIp", () => ({ getClientIp: () => "127.0.0.1" }));
vi.mock("@/lib/prisma", () => ({ prisma: { game: { findUnique: vi.fn() } } }));

const uid = "1234567890";

async function check(gameSlug: string) {
  const response = await POST(new NextRequest("http://localhost/api/lookup-uid", {
    method: "POST", body: JSON.stringify({ gameSlug, uid }),
  }));
  return response.json();
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Free Fire Lucky player lookup", () => {
  it("sends the same UID without a server to the Free Fire checker for both pages", async () => {
    const fetcher = vi.fn(async () => Response.json({ ok: true, nickname: "Test Player" }));
    vi.stubGlobal("fetch", fetcher);
    for (const slug of ["freefire-lucky", "free-fire"]) {
      expect(await check(slug)).toMatchObject({ nickname: "Test Player", verified: true });
    }
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenNthCalledWith(1, expect.stringMatching(/\/api\/v1\/ff\/check$/),
      expect.objectContaining({ method: "POST", body: JSON.stringify({ uid }) }));
    expect(getGameLookupConfig(" FreeFire-Lucky ")).toEqual(getGameLookupConfig("free-fire"));
    expect(getGameLookupConfig("freefire-indo")?.bay2GameCode).toBe("freefire_id");
  });

  it("never verifies an unknown UID", async () => {
    const fetcher = vi.fn(async () => Response.json({ error: "not_found" }, { status: 404 }));
    vi.stubGlobal("fetch", fetcher);
    expect(await check("freefire-lucky")).toMatchObject({
      nickname: null, verified: false, error: "Player not found — check your ID",
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("uses the regional fallback for a direct spin lookup when the primary is down", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetcher = vi.fn()
      .mockResolvedValueOnce(Response.json({ error: "unavailable" }, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ status: "APPROVED", username: "Backup Player" }));
    vi.stubGlobal("fetch", fetcher);
    expect(await lookupBay2GameNickname("freefire-lucky", uid)).toMatchObject({
      username: "Backup Player", success: true,
    });
    expect(new URL(fetcher.mock.calls[1][0]).searchParams.get("game")).toBe("freefire_bd");
  });

  it("does not report a network outage as an unknown player", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await check("freefire-lucky")).toMatchObject({
      verified: false, nickname: null, error: "Game check is currently unavailable",
    });
  });
});
