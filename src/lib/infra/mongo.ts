import { MongoClient, type Collection, type Db } from "mongodb";
import { getInfraConfig } from "./config";

export interface AppEventDocument {
  level: string;
  category: string;
  message: string;
  userId?: string;
  email?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

let mongoClient: MongoClient | null = null;
let mongoInitFailed = false;

async function getCollection(): Promise<Collection<AppEventDocument> | null> {
  if (mongoInitFailed) return null;

  const { mongo } = getInfraConfig();
  if (!mongo.enabled || !mongo.url) return null;

  try {
    if (!mongoClient) {
      mongoClient = new MongoClient(mongo.url);
      await mongoClient.connect();
    }

    const db: Db = mongoClient.db(mongo.dbName);
    return db.collection<AppEventDocument>(mongo.collection);
  } catch {
    mongoInitFailed = true;
    return null;
  }
}

export async function mongoInsertEvent(
  event: AppEventDocument,
): Promise<boolean> {
  const collection = await getCollection();
  if (!collection) return false;

  try {
    await collection.insertOne(event);
    return true;
  } catch {
    mongoInitFailed = true;
    return false;
  }
}

export async function mongoPing(): Promise<boolean> {
  const collection = await getCollection();
  if (!collection) return false;

  try {
    await collection.db.command({ ping: 1 });
    return true;
  } catch {
    mongoInitFailed = true;
    return false;
  }
}

export function getMongoBackend(): "mongodb" | "local" {
  const { mongo } = getInfraConfig();
  if (!mongo.enabled || mongoInitFailed) return "local";
  return "mongodb";
}
