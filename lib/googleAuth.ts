import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, EncryptJWT, jwtDecrypt, jwtVerify, type JWTPayload } from "jose";
import { z } from "zod";

const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
export const FLOW_SECONDS = 600;
export const SESSION_SECONDS = 7 * 24 * 60 * 60;
export const noStore = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

export function googleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const secret = process.env.CUSTOMER_SESSION_SECRET?.trim();
  const base = process.env.PUBLIC_APP_URL?.trim();
  if (!clientId || !clientSecret || !secret || secret.length < 32 || !base || !URL.canParse(base)) return null;

  const { origin, protocol, hostname } = new URL(base);
  const secure = protocol === "https:";
  if (!secure && !(protocol === "http:" && ["localhost", "127.0.0.1"].includes(hostname))) return null;
  const prefix = secure ? "__Host-" : "";
  return {
    clientId, clientSecret, origin,
    redirectUri: origin + "/auth/google/callback",
    key: createHash("sha256").update(secret).digest(),
    flowCookie: prefix + "sasuke_google_flow",
    sessionCookie: prefix + "sasuke_customer",
    cookie: { secure, httpOnly: true, sameSite: "lax" as const, path: "/" },
  };
}

type Config = NonNullable<ReturnType<typeof googleConfig>>;
const flow = z.object({ state: z.string(), nonce: z.string(), verifier: z.string(), returnTo: z.string() });
const customer = z.object({ sub: z.string().min(1), email: z.string().email(), name: z.string() });
type Purpose = "google-flow" | "customer";

function seal(config: Config, purpose: Purpose, data: JWTPayload) {
  const ttl = purpose === "google-flow" ? FLOW_SECONDS : SESSION_SECONDS;
  return new EncryptJWT(data)
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuer(config.origin).setAudience(purpose)
    .setIssuedAt().setExpirationTime(Math.floor(Date.now() / 1000) + ttl)
    .encrypt(config.key);
}

async function unseal<T>(config: Config, purpose: Purpose, schema: z.ZodType<T>, token?: string) {
  if (!token) return null;
  try {
    const { payload } = await jwtDecrypt(token, config.key, {
      issuer: config.origin, audience: purpose, requiredClaims: ["exp"],
      keyManagementAlgorithms: ["dir"], contentEncryptionAlgorithms: ["A256GCM"],
    });
    return schema.parse(payload);
  } catch {
    return null;
  }
}

export async function getCustomer(config: Config, token?: string) {
  return unseal(config, "customer", customer, token);
}

export function returnPage(origin: string, path: unknown) {
  if (typeof path !== "string" || path.length > 1500 || !path.startsWith("/") ||
      path.startsWith("//") || path.includes("\\") || !URL.canParse(path, origin)) return new URL(origin);
  const url = new URL(path, origin);
  if (url.origin !== origin || /^\/(api|auth|admin)(\/|$)/i.test(url.pathname)) return new URL(origin);
  return url;
}

export async function beginGoogle(config: Config, path: unknown) {
  const state = randomBytes(32).toString("base64url");
  const nonce = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: config.clientId, redirect_uri: config.redirectUri, response_type: "code",
    scope: "openid email profile", prompt: "select_account", state, nonce,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();
  const page = returnPage(config.origin, path);
  const token = await seal(config, "google-flow", {
    state, nonce, verifier, returnTo: page.pathname + page.search + page.hash,
  });
  return { url: url.href, token };
}

export async function readFlow(config: Config, token: string | undefined, state: string | null) {
  const data = await unseal(config, "google-flow", flow, token);
  return data && data.state === state ? data : null;
}

export async function finishGoogle(config: Config, login: z.infer<typeof flow>, code: string) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
    body: new URLSearchParams({
      grant_type: "authorization_code", code, client_id: config.clientId,
      client_secret: config.clientSecret, redirect_uri: config.redirectUri, code_verifier: login.verifier,
    }),
  });
  if (!res.ok) throw new Error("Google sign-in failed");
  const { id_token } = await res.json();
  const { payload } = await jwtVerify(id_token, googleKeys, {
    algorithms: ["RS256"], audience: config.clientId,
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    requiredClaims: ["sub", "email", "exp", "iat", "nonce"],
  });
  if (payload.nonce !== login.nonce || (payload.email_verified !== true && payload.email_verified !== "true") ||
      (payload.azp !== undefined && payload.azp !== config.clientId)) {
    throw new Error("Invalid Google identity");
  }
  // Keep only customer identity. Never send Google tokens to the browser.
  return seal(config, "customer", customer.parse({
    sub: payload.sub, email: payload.email,
    name: typeof payload.name === "string" ? payload.name.slice(0, 100) : "",
  }));
}
