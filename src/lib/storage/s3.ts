import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

const ALLOWED_ARCHIVE_MIMES = new Set([
  "application/zip",
  "application/x-zip-compressed",
  "application/gzip",
  "application/octet-stream",
]);

export function isStorageConfigured(): boolean {
  return Boolean(
    process.env.STORAGE_ACCESS_KEY?.trim() &&
      process.env.STORAGE_SECRET_KEY?.trim() &&
      process.env.STORAGE_BUCKET?.trim()
  );
}

function getS3Client(): S3Client {
  const endpoint = process.env.STORAGE_ENDPOINT?.trim() || undefined;
  return new S3Client({
    region: process.env.STORAGE_REGION?.trim() || "auto",
    endpoint,
    forcePathStyle: Boolean(endpoint),
    credentials: {
      accessKeyId: process.env.STORAGE_ACCESS_KEY!.trim(),
      secretAccessKey: process.env.STORAGE_SECRET_KEY!.trim(),
    },
  });
}

export function validateUploadRequest(params: {
  fileName: string;
  contentType: string;
  fileSizeBytes: number;
  kind: "image" | "asset";
}): { valid: boolean; error?: string } {
  if (!params.fileName || params.fileName.length > 180) {
    return { valid: false, error: "Invalid file name." };
  }
  if (params.fileName.includes("..") || params.fileName.includes("\\")) {
    return { valid: false, error: "File name contains disallowed characters." };
  }

  const maxBytes =
    params.kind === "image" ? 8 * 1024 * 1024 : 500 * 1024 * 1024;
  if (params.fileSizeBytes <= 0 || params.fileSizeBytes > maxBytes) {
    return {
      valid: false,
      error:
        params.kind === "image"
          ? "Image size must be under 8 MB."
          : "Asset archive size must be under 500 MB.",
    };
  }

  const allowed =
    params.kind === "image" ? ALLOWED_IMAGE_MIMES : ALLOWED_ARCHIVE_MIMES;
  if (!allowed.has(params.contentType)) {
    return { valid: false, error: `Unsupported MIME type: ${params.contentType}` };
  }

  return { valid: true };
}

export async function createPresignedDownloadUrl(
  fileKey: string,
  downloadFilename: string,
  expiresInSeconds = 300
): Promise<string | null> {
  if (!isStorageConfigured()) return null;

  const client = getS3Client();
  const safeName = downloadFilename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const command = new GetObjectCommand({
    Bucket: process.env.STORAGE_BUCKET!.trim(),
    Key: fileKey,
    ResponseContentDisposition: `attachment; filename="${safeName}"`,
  });

  return getSignedUrl(client, command, { expiresIn: expiresInSeconds });
}

export async function createPresignedUploadUrl(params: {
  key: string;
  contentType: string;
  expiresInSeconds?: number;
}): Promise<string | null> {
  if (!isStorageConfigured()) return null;

  const client = getS3Client();
  const command = new PutObjectCommand({
    Bucket: process.env.STORAGE_BUCKET!.trim(),
    Key: params.key,
    ContentType: params.contentType,
  });

  return getSignedUrl(client, command, {
    expiresIn: params.expiresInSeconds ?? 600,
  });
}
