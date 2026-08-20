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
