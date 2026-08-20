export type InfraBackend = "remote" | "local";

export interface InfraConfig {
  mongo: {
    enabled: boolean;
    url: string;
    dbName: string;
    collection: string;
  };
  redis: {
    enabled: boolean;
    url: string;
    keyPrefix: string;
  };
  elasticsearch: {
    enabled: boolean;
    node: string;
    index: string;
    username?: string;
    password?: string;
    apiKey?: string;
  };
}

function envFlag(name: string): boolean {
  const value = process.env[name]?.trim().toLowerCase();
  return value === "1" || value === "true" || value === "yes";
}

function hasValue(value?: string): boolean {
  return Boolean(value?.trim());
}

export function getInfraConfig(): InfraConfig {
  const mongoUrl = process.env.MONGODB_URL?.trim() ?? "";
  const redisUrl = process.env.REDIS_URL?.trim() ?? "";
  const esNode = process.env.ELASTICSEARCH_URL?.trim() ?? "";

  return {
    mongo: {
      enabled: envFlag("MONGODB_ENABLED") || hasValue(mongoUrl),
      url: mongoUrl,
      dbName: process.env.MONGODB_DB_NAME?.trim() || "share_file",
      collection: process.env.MONGODB_COLLECTION?.trim() || "app_events",
    },
    redis: {
      enabled: envFlag("REDIS_ENABLED") || hasValue(redisUrl),
      url: redisUrl,
      keyPrefix: process.env.REDIS_KEY_PREFIX?.trim() || "share-file:",
    },
    elasticsearch: {
      enabled: envFlag("ELASTICSEARCH_ENABLED") || hasValue(esNode),
      node: esNode,
      index: process.env.ELASTICSEARCH_INDEX?.trim() || "share-file-logs",
      username: process.env.ELASTICSEARCH_USERNAME?.trim(),
      password: process.env.ELASTICSEARCH_PASSWORD?.trim(),
      apiKey: process.env.ELASTICSEARCH_API_KEY?.trim(),
    },
  };
}

export function getInfraStatus() {
  const config = getInfraConfig();
  return {
    mongo: {
      backend: config.mongo.enabled ? ("remote" as const) : ("local" as const),
      configured: config.mongo.enabled,
    },
    redis: {
      backend: config.redis.enabled ? ("remote" as const) : ("local" as const),
      configured: config.redis.enabled,
    },
    elasticsearch: {
      backend: config.elasticsearch.enabled
        ? ("remote" as const)
        : ("local" as const),
      configured: config.elasticsearch.enabled,
    },
  };
}
