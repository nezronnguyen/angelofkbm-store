import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/auth";
import {
  createPresignedUploadUrl,
  isStorageConfigured,
  validateUploadRequest,
} from "@/lib/storage/s3";
import { slugify } from "@/lib/utils";

const uploadSchema = z.object({
  fileName: z.string().min(1).max(180),
  contentType: z.string().min(3).max(120),
  fileSizeBytes: z.number().int().positive(),
  kind: z.enum(["image", "asset"]),
});

export async function POST(request: Request) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }

  if (!isStorageConfigured()) {
    return NextResponse.json(
      {
        error:
          "S3-compatible storage is not configured. Set STORAGE_ACCESS_KEY, STORAGE_SECRET_KEY, and STORAGE_BUCKET.",
      },
      { status: 503 }
    );
  }

  const parsed = uploadSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid upload metadata." }, { status: 400 });
  }

  const validation = validateUploadRequest(parsed.data);
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const ext = parsed.data.fileName.split(".").pop()?.toLowerCase() || "bin";
  const baseName = slugify(parsed.data.fileName.replace(/\.[^.]+$/, ""));
  const key = `${parsed.data.kind}s/${Date.now()}-${baseName}.${ext}`;

  const uploadUrl = await createPresignedUploadUrl({
    key,
    contentType: parsed.data.contentType,
  });

  return NextResponse.json({ key, uploadUrl });
}
