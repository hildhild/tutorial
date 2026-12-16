import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutBucketCorsCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { config } from "../config.js";

function createClient(endpoint: string) {
  return new S3Client({
    endpoint,
    region: "us-east-1",
    forcePathStyle: true,
    credentials: { accessKeyId: config.S3_ACCESS_KEY, secretAccessKey: config.S3_SECRET_KEY },
  });
}

const s3 = createClient(config.S3_ENDPOINT);
const publicS3 = createClient(config.S3_PUBLIC_ENDPOINT);
const Bucket = config.S3_BUCKET;

export async function ensureBucket() {
  try {
    await s3.send(new HeadBucketCommand({ Bucket }));
  } catch {
    await s3.send(new CreateBucketCommand({ Bucket }));
  }

  await s3.send(
    new PutBucketCorsCommand({
      Bucket,
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedOrigins: [config.CORS_ORIGIN],
            AllowedMethods: ["GET", "PUT"],
            AllowedHeaders: ["*"],
            MaxAgeSeconds: 3600,
          },
        ],
      },
    }),
  );
}

export async function uploadFile(key: string, body: string | Buffer, contentType: string) {
  await s3.send(new PutObjectCommand({ Bucket, Key: key, Body: body, ContentType: contentType }));
}

export function uploadUrl(key: string, contentType: string, size: number, expiresIn = 300) {
  const command = new PutObjectCommand({ Bucket, Key: key, ContentType: contentType, ContentLength: size });
  return getSignedUrl(publicS3, command, {
    expiresIn,
    signableHeaders: new Set(["content-type", "content-length"]),
  });
}

export async function fileInfo(key: string) {
  try {
    const head = await s3.send(new HeadObjectCommand({ Bucket, Key: key }));
    return { size: head.ContentLength ?? 0, contentType: head.ContentType ?? "" };
  } catch {
    return null;
  }
}

export async function deleteFile(key: string) {
  await s3.send(new DeleteObjectCommand({ Bucket, Key: key }));
}

export function downloadUrl(key: string, filename?: string, expiresIn = 300) {
  const command = new GetObjectCommand({
    Bucket,
    Key: key,
    ResponseContentDisposition: filename ? `attachment; filename="${filename}"` : undefined,
  });
  return getSignedUrl(publicS3, command, { expiresIn });
}
