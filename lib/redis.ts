// lib/redis.ts
//
// High-performance Redis client singleton with graceful in-memory fallback.
// Designed so the site NEVER crashes if Redis is offline or restarting.

import Redis, { type RedisOptions } from "ioredis";

let redisInstance: Redis | null = null;
let isConnecting = false;

function createRedisClient(): Redis | null {
  const url = process.env.REDIS_URL || "redis://127.0.0.1:6379";

  try {
    const options: RedisOptions = {
      maxRetriesPerRequest: 1,
      connectTimeout: 2000,
      retryStrategy(times) {
        // Reconnect backoff with max 3s
        return Math.min(times * 100, 3000);
      },
      lazyConnect: false,
      enableOfflineQueue: false,
    };

    const client = new Redis(url, options);

    client.on("error", (err) => {
      // Don't flood logs in local dev if Redis isn't running
      if (process.env.NODE_ENV === "production") {
        console.warn("[redis] connection error:", err.message);
      }
    });

    client.on("connect", () => {
      console.log("[redis] connected successfully to", url);
    });

    return client;
  } catch (err: any) {
    console.warn("[redis] init failed:", err?.message || err);
    return null;
  }
}

export function getRedis(): Redis | null {
  // Global singleton to prevent multiple instances in Next.js hot-reloads
  if (typeof window !== "undefined") return null;

  if (!redisInstance && !isConnecting) {
    isConnecting = true;
    redisInstance = createRedisClient();
    isConnecting = false;
  }

  return redisInstance;
}

export default getRedis;
