import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/secureLogger";
import { getRedis } from "@/lib/redis";

const memStore = new Map<string, number[]>();

export async function checkRateLimitRedis(
  key: string,
  max: number,
  windowMs: number,
  ip?: string
): Promise<boolean | null> {
  try {
    const redis = getRedis();
    if (!redis || redis.status !== "ready") return null;

    const redisKey = `rl:${key}`;
    const count = await redis.incr(redisKey);

    if (count === 1) {
      await redis.pexpire(redisKey, windowMs);
    }

    if (count > max) {
      logSecurityEvent({
        event: "rate_limit_exceeded",
        detail: key,
        ip,
        count,
        max,
      });
      return false;
    }

    return true;
  } catch {
    // If Redis call fails, return null so caller falls back to DB/memory
    return null;
  }
}

export function checkRateLimitMemory(
  key: string,
  max: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;
  let timestamps = (memStore.get(key) ?? []).filter((t) => t > cutoff);

  if (timestamps.length >= max) {
    memStore.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  memStore.set(key, timestamps);
  return true;
}

export async function checkRateLimitDb(
  key: string,
  max: number,
  windowMs: number,
  ip?: string
): Promise<boolean> {
  // 1. Try blazing-fast Redis rate limiting first if available
  const redisResult = await checkRateLimitRedis(key, max, windowMs, ip);
  if (redisResult !== null) {
    return redisResult;
  }

  // 2. Fallback to PostgreSQL
  const now = new Date();
  const windowStart = new Date(now.getTime() - windowMs);

  try {
    const count = await prisma.rateLimitEntry.count({
      where: {
        key,
        createdAt: { gte: windowStart },
      },
    });

    if (count >= max) {
      logSecurityEvent({
        event: "rate_limit_exceeded",
        detail: key,
        ip,
        count,
        max,
      });
      prisma.rateLimitEntry
        .deleteMany({ where: { key, createdAt: { lt: windowStart } } })
        .catch(() => {});
      return false;
    }

    await prisma.rateLimitEntry.create({ data: { key, ip: ip ?? null } });

    prisma.rateLimitEntry
      .deleteMany({ where: { key, createdAt: { lt: windowStart } } })
      .catch(() => {});

    return true;
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[rateLimit] DB unreachable in development, falling back to memory:", (err as Error).message);
      return checkRateLimitMemory(key, max, windowMs);
    }
    // ✅ Fail-closed: block request ពេល DB មិន available (production only)
    // មិន fallback ទៅ memory ទេ — ការពារ bypass after server restart
    console.error("[rateLimit] DB error, blocking as precaution:", err);
    logSecurityEvent({
      event: "rate_limit_exceeded",
      detail: `DB unavailable for key: ${key} — blocking as precaution`,
      ip,
    });
    return false;
  }
}

export async function applyRateLimit(
  key: string,
  max: number,
  windowMs: number,
  ip?: string
): Promise<Response | null> {
  if (
    process.env.NODE_ENV !== "production" ||
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip === "unknown"
  ) {
    return null;
  }

  const allowed = await checkRateLimitDb(key, max, windowMs, ip);
  if (!allowed) {
    return new Response(
      JSON.stringify({ error: "Too many requests. Please try again later." }),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": String(Math.ceil(windowMs / 1000)),
          "Cache-Control": "no-store",
        },
      }
    );
  }
  return null;
}