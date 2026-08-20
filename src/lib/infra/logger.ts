import { Client as ElasticsearchClient } from "@elastic/elasticsearch";
import { prisma } from "@/lib/prisma";
import { getInfraConfig } from "./config";
import { mongoInsertEvent } from "./mongo";

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogEvent {
  level: LogLevel;
  category: string;
  message: string;
  userId?: string;
  email?: string;
  metadata?: Record<string, unknown>;
}

let esClient: ElasticsearchClient | null = null;
let esInitFailed = false;

function getElasticsearch(): ElasticsearchClient | null {
  if (esInitFailed) return null;

  const { elasticsearch } = getInfraConfig();
  if (!elasticsearch.enabled || !elasticsearch.node) return null;

  if (!esClient) {
    try {
      esClient = new ElasticsearchClient({
        node: elasticsearch.node,
        auth: elasticsearch.apiKey
          ? { apiKey: elasticsearch.apiKey }
          : elasticsearch.username && elasticsearch.password
            ? {
                username: elasticsearch.username,
                password: elasticsearch.password,
              }
            : undefined,
      });
    } catch {
      esInitFailed = true;
      return null;
    }
  }

  return esClient;
}

async function writeToElasticsearch(event: LogEvent): Promise<boolean> {
  const client = getElasticsearch();
  if (!client) return false;

  const { elasticsearch } = getInfraConfig();

  try {
    await client.index({
      index: elasticsearch.index,
      document: {
        ...event,
        "@timestamp": new Date().toISOString(),
      },
    });
    return true;
  } catch {
    esInitFailed = true;
    return false;
  }
}

async function writeToMongo(event: LogEvent): Promise<boolean> {
  return mongoInsertEvent({
    level: event.level,
    category: event.category,
    message: event.message,
    userId: event.userId,
    email: event.email,
    metadata: event.metadata,
    createdAt: new Date(),
  });
}

async function writeToSqlite(event: LogEvent): Promise<void> {
  await prisma.appEvent.create({
    data: {
      level: event.level,
      category: event.category,
      message: event.message,
      userId: event.userId,
      email: event.email,
      metadata: event.metadata ? JSON.stringify(event.metadata) : null,
    },
  });
}

export async function logEvent(event: LogEvent): Promise<void> {
  const config = getInfraConfig();

  if (config.elasticsearch.enabled) {
    const ok = await writeToElasticsearch(event);
    if (ok) return;
  }

  if (config.mongo.enabled) {
    const ok = await writeToMongo(event);
    if (ok) return;
  }

  try {
    await writeToSqlite(event);
  } catch (error) {
    console.error("[logEvent] fallback sqlite failed:", error);
  }
}

export async function elasticsearchPing(): Promise<boolean> {
  const client = getElasticsearch();
  if (!client) return false;

  try {
    await client.ping();
    return true;
  } catch {
    esInitFailed = true;
    return false;
  }
}

export function getLoggerBackend(): "elasticsearch" | "mongodb" | "sqlite" {
  const config = getInfraConfig();
  if (config.elasticsearch.enabled && !esInitFailed) return "elasticsearch";
  if (config.mongo.enabled) return "mongodb";
  return "sqlite";
}
