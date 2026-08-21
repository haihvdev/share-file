import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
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
  elasticsearchPing,
} from "@/lib/infra";

export async function GET() {
  const status = getInfraStatus();

  const [dbOk, esOk] = await Promise.all([
    prisma
      .$queryRaw`SELECT 1`
      .then(() => true)
      .catch(() => false),
    status.elasticsearch.configured ? elasticsearchPing() : Promise.resolve(false),
  ]);

  return NextResponse.json({
    ok: dbOk,
    database: {
      backend: "postgres",
      connected: dbOk,
    },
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
