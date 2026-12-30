import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";
import { createPresignedDownloadUrl, isStorageConfigured } from "@/lib/storage/s3";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database not configured." },
      { status: 503 }
    );
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  const entitlement = await prisma.download.findUnique({
    where: { id },
    include: {
      product: true,
      order: { include: { payment: true } },
    },
  });

  if (!entitlement) {
    return NextResponse.json(
      { error: "Download entitlement not found." },
      { status: 404 }
    );
  }

  if (entitlement.userId !== user.id && user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const isPaidOrFree =
    entitlement.order.totalCents === 0 ||
    entitlement.order.payment?.status === "PAID";

  if (!isPaidOrFree) {
    return NextResponse.json(
      { error: "Payment verification is required before downloading." },
      { status: 403 }
    );
  }

  if (entitlement.downloadCount >= entitlement.maxDownloads) {
    return NextResponse.json(
      { error: "Maximum download limit reached. Open a Discord support ticket to reset." },
      { status: 403 }
    );
  }

  if (!entitlement.product.fileKey) {
    return NextResponse.json(
      {
        error:
          "This item is fulfilled as a live service or custom Discord ticket delivery rather than a direct ZIP download.",
      },
      { status: 400 }
    );
  }

  if (!isStorageConfigured()) {
    return NextResponse.json(
      {
        error:
          "S3-compatible asset storage is not configured yet (STORAGE_ACCESS_KEY / STORAGE_SECRET_KEY / STORAGE_BUCKET). Contact support in Discord with your verified Order ID.",
        fileKey: entitlement.product.fileKey,
      },
      { status: 503 }
    );
  }

  const signedUrl = await createPresignedDownloadUrl(
    entitlement.product.fileKey,
    `${entitlement.product.slug}-v${entitlement.product.version}.zip`,
    300
  );

  if (!signedUrl) {
    return NextResponse.json(
      { error: "Could not generate secure download link." },
      { status: 500 }
    );
  }

  await prisma.$transaction([
    prisma.download.update({
      where: { id: entitlement.id },
      data: {
        downloadCount: { increment: 1 },
        lastDownloadedAt: new Date(),
      },
    }),
    prisma.product.update({
      where: { id: entitlement.productId },
      data: { downloadCount: { increment: 1 } },
    }),
  ]);

  return NextResponse.json({
    downloadUrl: signedUrl,
    expiresInSeconds: 300,
    remainingDownloads: entitlement.maxDownloads - (entitlement.downloadCount + 1),
  });
}
