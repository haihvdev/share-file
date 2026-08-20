import { NextResponse } from "next/server";
import {
  getS3Bucket,
  getS3BucketPrefix,
  isMinioMode,
  usesBucketSubfolder,
} from "@/lib/s3";
import {
  getInfraStatus,
  getCacheBackend,
  getLoggerBackend,
  getMongoBackend,
  elasticsearchPing,
  mongoPing,
} from "@/lib/infra";

export async function GET() {
  const status = getInfraStatus();

  const [esOk, mongoOk] = await Promise.all([
    status.elasticsearch.configured ? elasticsearchPing() : Promise.resolve(false),
    status.mongo.configured ? mongoPing() : Promise.resolve(false),
  ]);

  return NextResponse.json({
    ok: true,
    database: "sqlite",
    cache: {
      backend: getCacheBackend(),
      configured: status.redis.configured,
    },
    logger: {
      backend: getLoggerBackend(),
      elasticsearch: {
        configured: status.elasticsearch.configured,
        connected: esOk,
      },
      mongodb: {
        configured: status.mongo.configured,
        connected: mongoOk,
        backend: getMongoBackend(),
      },
    },
    storage: {
      backend: isMinioMode() ? "minio" : "s3",
      bucket: getS3Bucket(),
      subfolder: usesBucketSubfolder() ? getS3BucketPrefix() : null,
      location: usesBucketSubfolder()
        ? `${getS3Bucket()}/${getS3BucketPrefix()}`
        : getS3Bucket(),
    },
  });
}
