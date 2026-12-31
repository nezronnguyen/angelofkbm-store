import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/auth";
import {
  createPresignedUploadUrl,
  isStorageConfigured,
  validateUploadRequest,
} from "@/lib/storage/s3";
import { slugify } from "@/lib/utils";
import { parseJsonBody } from "@/lib/api-utils";

const uploadSchema = z.object({
  fileName: z.string().min(1).max(180),
  contentType: z.string().min(3).max(120),
  fileSizeBytes: z.number().int().positive(),
  kind: z.enum(["image", "asset"]),
});

export async function POST(request: Request) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Không có quyền quản trị." }, { status: authResult.status });
  }

  if (!isStorageConfigured()) {
    return NextResponse.json(
      {
        error:
          "Kho lưu trữ S3 chưa được cấu hình (STORAGE_ACCESS_KEY, STORAGE_SECRET_KEY, STORAGE_BUCKET).",
      },
      { status: 503 }
    );
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) {
    return NextResponse.json({ error: "Dữ liệu tải lên không hợp lệ." }, { status: 400 });
  }

  const parsed = uploadSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Thông tin tệp tải lên không hợp lệ." }, { status: 400 });
  }

  const validation = validateUploadRequest(parsed.data);
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const rawExt = parsed.data.fileName.includes(".")
    ? parsed.data.fileName.split(".").pop()?.toLowerCase() || ""
    : "";
  const ext = rawExt.replace(/[^a-z0-9]/g, "").slice(0, 12) || "bin";
  const baseName = slugify(parsed.data.fileName.replace(/\.[^.]+$/, "")) || "file";
  const key = `${parsed.data.kind}s/${Date.now()}-${baseName}.${ext}`;

  const uploadUrl = await createPresignedUploadUrl({
    key,
    contentType: parsed.data.contentType,
  });

  return NextResponse.json({ key, uploadUrl });
}
