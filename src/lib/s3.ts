import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
  type S3ClientConfig,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

function env(name: string, fallback = ""): string {
  return process.env[name]?.trim() ?? fallback;
}

const endpoint = env("S3_ENDPOINT");
const region = env("S3_REGION", env("AWS_REGION", "us-east-1"));
const bucket = env("S3_BUCKET_NAME");
const accessKeyId = env("S3_ACCESS_KEY_ID", env("AWS_ACCESS_KEY_ID"));
const secretAccessKey = env("S3_SECRET_ACCESS_KEY", env("AWS_SECRET_ACCESS_KEY"));
const publicUrlPrefix = env("S3_PUBLIC_URL_PREFIX").replace(/\/$/, "");
const forcePathStyle =
  env("S3_FORCE_PATH_STYLE").toLowerCase() === "true" ||
  (env("S3_FORCE_PATH_STYLE").toLowerCase() !== "false" && Boolean(endpoint));

/** Thư mục con trong bucket (tùy chọn). Để trống → lưu ở root bucket. */
const bucketPrefix = env("S3_BUCKET_PREFIX")
  .replace(/^\/+|\/+$/g, "")
  .replace(/\/+/g, "/");

function createS3Client(): S3Client {
  const config: S3ClientConfig = {
    region,
    credentials:
      accessKeyId && secretAccessKey
        ? { accessKeyId, secretAccessKey }
        : undefined,
  };

  if (endpoint) {
    config.endpoint = endpoint;
    config.forcePathStyle = forcePathStyle;
  }

  return new S3Client(config);
}

export const s3 = createS3Client();

export function getS3Bucket(): string {
  return bucket;
}

export function getS3BucketPrefix(): string {
  return bucketPrefix;
}

export function isMinioMode(): boolean {
  return Boolean(endpoint);
}

/** true khi S3_BUCKET_PREFIX được cấu hình */
export function usesBucketSubfolder(): boolean {
  return Boolean(bucketPrefix);
}

/** Ghép prefix bucket vào key tương đối */
export function resolveS3Key(relativeKey: string): string {
  const normalized = relativeKey.replace(/^\/+/, "");
  if (!bucketPrefix) return normalized;
  if (normalized.startsWith(`${bucketPrefix}/`)) return normalized;
  return `${bucketPrefix}/${normalized}`;
}

/** Bỏ prefix khi hiển thị (tùy chọn) */
export function stripS3Prefix(key: string): string {
  if (!bucketPrefix) return key;
  const prefix = `${bucketPrefix}/`;
  return key.startsWith(prefix) ? key.slice(prefix.length) : key;
}

export function getPublicObjectUrl(key: string): string | null {
  if (!publicUrlPrefix) return null;
  const relative = stripS3Prefix(key.replace(/^\/+/, ""));
  return `${publicUrlPrefix}/${relative}`;
}

export function buildS3Key(userId: string, fileName: string): string {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const relativeKey = `uploads/${userId}/${Date.now()}-${safeName}`;
  return resolveS3Key(relativeKey);
}

export async function uploadToS3(
  key: string,
  body: Buffer,
  contentType: string,
) {
  if (!bucket) {
    throw new Error("S3_BUCKET_NAME chưa được cấu hình");
  }

  const objectKey = resolveS3Key(key);

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: objectKey,
      Body: body,
      ContentType: contentType,
    }),
  );
}

export async function deleteFromS3(key: string) {
  if (!bucket) return;
  await s3.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: resolveS3Key(key),
    }),
  );
}

export async function getPresignedDownloadUrl(
  key: string,
  fileName: string,
  expiresIn = 3600,
) {
  if (!bucket) {
    throw new Error("S3_BUCKET_NAME chưa được cấu hình");
  }

  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: resolveS3Key(key),
    ResponseContentDisposition: `inline; filename="${encodeURIComponent(fileName)}"`,
  });

  return getSignedUrl(s3, command, { expiresIn });
}

export async function getObjectBuffer(key: string): Promise<Buffer> {
  if (!bucket) {
    throw new Error("S3_BUCKET_NAME chưa được cấu hình");
  }

  const response = await s3.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: resolveS3Key(key),
    }),
  );

  const bytes = await response.Body?.transformToByteArray();
  if (!bytes) throw new Error("Không đọc được file từ S3/MinIO");
  return Buffer.from(bytes);
}
