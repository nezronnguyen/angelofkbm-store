import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";
import { createPresignedDownloadUrl, isStorageConfigured } from "@/lib/storage/s3";
import { dbErrorResponse } from "@/lib/api-utils";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Cơ sở dữ liệu chưa được cấu hình." },
      { status: 503 }
    );
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
  }

  try {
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
        { error: "Không tìm thấy quyền tải xuống này." },
        { status: 404 }
      );
    }

    if (entitlement.userId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Bạn không có quyền truy cập tệp này." },
        { status: 403 }
      );
    }

    const isPaidOrFree =
      entitlement.order.totalCents === 0 ||
      entitlement.order.payment?.status === "PAID";

    if (!isPaidOrFree) {
      return NextResponse.json(
        { error: "Đơn hàng cần được xác nhận thanh toán trước khi tải xuống." },
        { status: 403 }
      );
    }

    if (entitlement.expiresAt && new Date() > entitlement.expiresAt) {
      return NextResponse.json(
        {
          error:
            "Liên kết tải xuống đã hết hạn. Vui lòng mở Ticket Discord để được hỗ trợ cấp lại.",
        },
        { status: 403 }
      );
    }

    if (entitlement.downloadCount >= entitlement.maxDownloads) {
      return NextResponse.json(
        {
          error:
            "Bạn đã dùng hết số lượt tải cho phép. Vui lòng mở Ticket Discord để mở thêm lượt.",
        },
        { status: 403 }
      );
    }

    if (!entitlement.product.fileKey?.trim()) {
      return NextResponse.json(
        {
          error:
            "Sản phẩm này chưa có link tải trực tiếp. Vui lòng mở Ticket Discord kèm Mã Đơn Hàng để Staff gửi tệp.",
        },
        { status: 400 }
      );
    }

    const rawKey = entitlement.product.fileKey.trim();
    const isDirectUrl = /^https?:\/\//i.test(rawKey);

    if (!isDirectUrl && !isStorageConfigured()) {
      return NextResponse.json(
        {
          error:
            "Sản phẩm này đang dùng mã lưu trữ nội bộ (chưa gắn link tải trực tiếp). Vui lòng mở Ticket Discord kèm Mã Đơn Hàng để Staff gửi tệp hoặc gắn link tải trong Admin.",
          fileKey: rawKey,
        },
        { status: 503 }
      );
    }

    const claimed = await prisma.download.updateMany({
      where: {
        id: entitlement.id,
        downloadCount: { lt: entitlement.maxDownloads },
      },
      data: {
        downloadCount: { increment: 1 },
        lastDownloadedAt: new Date(),
      },
    });

    if (claimed.count === 0) {
      return NextResponse.json(
        {
          error:
            "Bạn đã dùng hết số lượt tải cho phép. Vui lòng mở Ticket Discord để mở thêm lượt.",
        },
        { status: 403 }
      );
    }

    let resolvedUrl: string | null = null;
    if (isDirectUrl) {
      resolvedUrl = rawKey;
    } else {
      resolvedUrl = await createPresignedDownloadUrl(
        rawKey,
        `${entitlement.product.slug}-v${entitlement.product.version}.zip`,
        300
      );
    }

    if (!resolvedUrl) {
      await prisma.download
        .update({
          where: { id: entitlement.id },
          data: { downloadCount: { decrement: 1 } },
        })
        .catch(() => null);
      return NextResponse.json(
        { error: "Không thể tạo liên kết tải bảo mật lúc này." },
        { status: 500 }
      );
    }

    await prisma.product.update({
      where: { id: entitlement.productId },
      data: { downloadCount: { increment: 1 } },
    });

    return NextResponse.json({
      downloadUrl: resolvedUrl,
      expiresInSeconds: isDirectUrl ? null : 300,
      remainingDownloads: Math.max(
        0,
        entitlement.maxDownloads - (entitlement.downloadCount + 1)
      ),
    });
  } catch (error) {
    console.error("[GET /api/downloads/[id]]", error);
    return dbErrorResponse(error, "Không thể xử lý yêu cầu tải xuống.");
  }
}
