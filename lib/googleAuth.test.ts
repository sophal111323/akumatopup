import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { SignJWT } from "jose";
import { POST, GET, DELETE } from "@/app/api/auth/route";
import { GET as callback } from "@/app/auth/google/callback/route";
import { googleConfig, returnPage } from "./googleAuth";

// Use local Google signing keys. No request is sent to Google.
const keys = vi.hoisted(() => ({ publicKey: undefined as CryptoKey | undefined }));
vi.mock("@/lib/prisma", () => ({ prisma: { customerProfile: { findUnique: async () => null } } }));
vi.mock("jose", async (importOriginal) => ({
  ...await importOriginal<typeof import("jose")>(),
  createRemoteJWKSet: () => async () => keys.publicKey,
}));

const site = "https://akumatopup.com";
const client = "test.apps.googleusercontent.com";
const auth = site + "/api/auth";
const redirect = site + "/auth/google/callback";
const request = (method: string, cookie = "", origin = site) =>
  new NextRequest(auth, {
    method, headers: { origin, cookie },
    body: method === "POST" ? JSON.stringify({ returnTo: "/order?tab=active#details" }) : undefined,
  });

async function start() {
  const res = await POST(request("POST"));
  const url = new URL((await res.json()).url);
  const cookie = res.cookies.get("__Host-sasuke_google_flow")!;
  const target = new URL(redirect);
  target.searchParams.set("state", url.searchParams.get("state")!);
  return {
    url, target, cookie,
    finish: () => callback(new NextRequest(target, { headers: { cookie: cookie.name + "=" + cookie.value } })),
  };
}

beforeEach(() => {
  vi.stubEnv("GOOGLE_CLIENT_ID", client);
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "private-test-value");
  vi.stubEnv("PUBLIC_APP_URL", site);
  vi.stubEnv("CUSTOMER_SESSION_SECRET", "a".repeat(64));
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("customer account", () => {
  it("keeps guest access when login is not configured", async () => {
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    expect((await POST(request("POST"))).status).toBe(503);
    expect(await (await GET(request("GET"))).json()).toEqual({ authenticated: false, user: null });
  });

  it("rejects cross-origin session changes and unsafe return URLs", async () => {
    expect((await POST(request("POST", "", "https://example.com"))).status).toBe(403);
    expect((await DELETE(request("DELETE", "", "https://example.com"))).status).toBe(403);
    for (const path of ["//example.com", "https://example.com", "/auth/google/callback", "/api/auth"]) {
      expect(returnPage(site, path).href).toBe(site + "/");
    }
  });

  it("allows HTTP only for local development", () => {
    vi.stubEnv("PUBLIC_APP_URL", "http://example.com");
    expect(googleConfig()).toBeNull();
    vi.stubEnv("PUBLIC_APP_URL", "http://localhost:3000");
    expect(googleConfig()?.redirectUri).toBe("http://localhost:3000/auth/google/callback");
  });

  it("does not exchange cancelled or mismatched callbacks", async () => {
    const { target, finish } = await start();
    target.searchParams.set("error", "access_denied");
    expect((await finish()).headers.get("location")).toContain("googleLogin=cancelled");
    target.search = "?state=other&code=test";
    expect((await finish()).headers.get("location")).toBe(site + "/?googleLogin=error");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("checks Google identity and PKCE, issues an isolated customer cookie, and signs out", async () => {
    const { generateKeyPair } = await import("jose");
    const { publicKey, privateKey } = await generateKeyPair("RS256");
    keys.publicKey = publicKey;
    const { url, cookie, target, finish } = await start();
    expect(url.origin).toBe("https://accounts.google.com");
    expect(url.searchParams.get("redirect_uri")).toBe(redirect);
    expect(url.searchParams.get("scope")).toBe("openid email profile");
    expect(url.href).not.toContain("private-test-value");
    expect(cookie).toMatchObject({ secure: true, httpOnly: true, sameSite: "lax", maxAge: 600 });
    target.searchParams.set("code", "test-code");
    const sign = (nonce: string, verified = true) =>
      new SignJWT({ name: "Test", email: "customer@example.com", email_verified: verified, nonce })
        .setProtectedHeader({ alg: "RS256" }).setSubject("123")
        .setIssuer("https://accounts.google.com").setAudience(client)
        .setIssuedAt().setExpirationTime("5m").sign(privateKey);
    const nonce = url.searchParams.get("nonce")!;
    for (const token of [await sign("other"), await sign(nonce, false)]) {
      vi.mocked(fetch).mockResolvedValueOnce(Response.json({ id_token: token }));
      const rejected = await finish();
      expect(rejected.headers.get("location")).toContain("googleLogin=error");
      expect(rejected.cookies.get("__Host-sasuke_customer")).toBeUndefined();
    }
    vi.mocked(fetch).mockResolvedValueOnce(Response.json({ id_token: await sign(nonce) }));
    const res = await finish();
    const body = vi.mocked(fetch).mock.calls.at(-1)![1]!.body as URLSearchParams;
    expect(createHash("sha256").update(body.get("code_verifier")!).digest("base64url"))
      .toBe(url.searchParams.get("code_challenge"));
    expect(res.headers.get("location")).toBe(site + "/order?tab=active&googleLogin=success#details");
    const session = res.cookies.get("__Host-sasuke_customer")!;
    expect(session).toMatchObject({ secure: true, httpOnly: true, maxAge: 604800 });
    expect(res.cookies.get(cookie.name)?.maxAge).toBe(0);
    const value = session.name + "=" + session.value;
    const profile = await GET(request("GET", value));
    expect(await profile.json()).toEqual({ authenticated: true, user: { name: "Test", email: "customer@example.com", username: "customer", avatar: null } });
    const invalid = await GET(request("GET", session.name + "=" + cookie.value));
    expect((await invalid.json()).authenticated).toBe(false);
    expect((await DELETE(request("DELETE", value))).cookies.get(session.name)?.maxAge).toBe(0);
    vi.useFakeTimers();
    try {
      vi.advanceTimersByTime(8 * 86400000);
      expect((await (await GET(request("GET", value))).json()).authenticated).toBe(false);
    } finally { vi.useRealTimers(); }
  });
});
