import Redis from "ioredis";
import { getInfraConfig } from "./config";

interface MemoryEntry {
  value: string;
  expiresAt?: number;
}

const memoryStore = new Map<string, MemoryEntry>();
let redisClient: Redis | null = null;
let redisInitFailed = false;

function getRedis(): Redis | null {
  if (redisInitFailed) return null;

  const { redis } = getInfraConfig();
  if (!redis.enabled || !redis.url) return null;

  if (!redisClient) {
    try {
      redisClient = new Redis(redis.url, {
        maxRetriesPerRequest: 1,
        lazyConnect: true,
        enableOfflineQueue: false,
      });
      redisClient.on("error", () => {
        redisInitFailed = true;
      });
    } catch {
      redisInitFailed = true;
      return null;
    }
  }

  return redisClient;
}

function memoryGet(key: string): string | null {
  const entry = memoryStore.get(key);
  if (!entry) return null;
  if (entry.expiresAt && entry.expiresAt <= Date.now()) {
    memoryStore.delete(key);
    return null;
  }
  return entry.value;
}

function memorySet(key: string, value: string, ttlSeconds?: number) {
  memoryStore.set(key, {
    value,
    expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : undefined,
  });
}

export async function cacheGet(key: string): Promise<string | null> {
  const { redis } = getInfraConfig();
  const fullKey = `${redis.keyPrefix}${key}`;
  const client = getRedis();

  if (client) {
    try {
      if (!client.status || client.status === "wait") {
        await client.connect();
      }
      return await client.get(fullKey);
    } catch {
      redisInitFailed = true;
    }
  }

  return memoryGet(fullKey);
}

export async function cacheSet(
  key: string,
  value: string,
  ttlSeconds = 300,
): Promise<void> {
  const { redis } = getInfraConfig();
  const fullKey = `${redis.keyPrefix}${key}`;
  const client = getRedis();

  if (client) {
    try {
      if (!client.status || client.status === "wait") {
        await client.connect();
      }
      await client.set(fullKey, value, "EX", ttlSeconds);
      return;
    } catch {
      redisInitFailed = true;
    }
  }

  memorySet(fullKey, value, ttlSeconds);
}

export async function cacheDel(key: string): Promise<void> {
  const { redis } = getInfraConfig();
  const fullKey = `${redis.keyPrefix}${key}`;
  const client = getRedis();

  if (client) {
    try {
      if (!client.status || client.status === "wait") {
        await client.connect();
      }
      await client.del(fullKey);
      return;
    } catch {
      redisInitFailed = true;
    }
  }

  memoryStore.delete(fullKey);
}

export async function cacheDelPattern(pattern: string): Promise<void> {
  const { redis } = getInfraConfig();
  const fullPattern = `${redis.keyPrefix}${pattern}`;
  const client = getRedis();

  if (client) {
    try {
      if (!client.status || client.status === "wait") {
        await client.connect();
      }
      const keys = await client.keys(fullPattern);
      if (keys.length > 0) await client.del(...keys);
      return;
    } catch {
      redisInitFailed = true;
    }
  }

  const prefix = fullPattern.replace("*", "");
  for (const key of memoryStore.keys()) {
    if (key.startsWith(prefix)) {
      memoryStore.delete(key);
    }
  }
}

export function getCacheBackend(): "redis" | "memory" {
  const { redis } = getInfraConfig();
  if (!redis.enabled || redisInitFailed) return "memory";
  return "redis";
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
const MAX_CACHE_VALUE_BYTES = 2 * 1024 * 1024;

/** JSON.stringify biến Date thành ISO string — khôi phục lại Date khi đọc cache */
function reviveDates(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reviveDates);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = reviveDates(v);
    }
    return out;
  }
  if (typeof value === "string" && ISO_DATE_RE.test(value)) {
    return new Date(value);
  }
  return value;
}

/**
 * Read-through cache cho kết quả truy vấn PostgreSQL.
 * - Cache miss → chạy fetcher → ghi Redis (fallback memory) kèm TTL.
 * - Giá trị null/undefined không được cache (tránh stale negative).
 * - Giá trị serialize vượt 2MB bị bỏ qua (bảo vệ bộ nhớ Redis).
 */
export async function cachedJson<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>,
): Promise<T> {
  const cached = await cacheGet(key);
  if (cached !== null) {
    try {
      return reviveDates(JSON.parse(cached)) as T;
    } catch {
      /* giá trị hỏng — fetch lại */
    }
  }

  const fresh = await fetcher();
  if (fresh === null || fresh === undefined) return fresh;

  const serialized = JSON.stringify(fresh);
  if (serialized.length <= MAX_CACHE_VALUE_BYTES) {
    await cacheSet(key, serialized, ttlSeconds);
  }
  return fresh;
}
