import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import { publishProductDirectlyToDiscord } from "@/lib/discord/studio";
import { dbErrorResponse, parseJsonBody } from "@/lib/api-utils";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json(
      {
        error:
          authResult.status === 401
            ? "Vui lòng đăng nhập."
            : "Không có quyền quản trị.",
      },
      { status: authResult.status }
    );
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Cơ sở dữ liệu chưa được cấu hình." },
      { status: 503 }
    );
  }

  try {
    const { id } = await context.params;
    const raw = await parseJsonBody(request);
    const body =
      raw.ok && typeof raw.data === "object" && raw.data !== null
        ? (raw.data as { discordRoomKey?: string })
        : {};

    const product = await prisma.product.findUnique({
      where: { id },
      include: { category: { select: { name: true, slug: true } } },
    });
    if (!product) {
      return NextResponse.json(
        { error: "Không tìm thấy sản phẩm." },
        { status: 404 }
      );
    }

    const result = await publishProductDirectlyToDiscord({
      name: product.name,
      slug: product.slug,
      shortDescription: product.shortDescription,
      description: product.description,
      marketplace: product.marketplace,
      categoryName: product.category.name,
      categorySlug: product.category.slug,
      priceCents: product.priceCents,
      isFree: product.isFree,
      version: product.version,
      frameworks: product.frameworks,
      thumbnailUrl: product.thumbnailUrl,
      galleryUrls: product.galleryUrls,
      fileKey: product.fileKey,
      discordRoomKey: body.discordRoomKey || "auto",
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error || "Không thể đăng bài lên Discord.", result },
        { status: 502 }
      );
    }

    if (result.postUrl) {
      await prisma.product.update({
        where: { id: product.id },
        data: { discordPurchaseUrl: result.postUrl },
      });
    }

    return NextResponse.json({
      ok: true,
      postUrl: result.postUrl,
      roomName: result.roomName,
    });
  } catch (error) {
    console.error("[POST /api/admin/products/[id]/publish-discord]", error);
    return dbErrorResponse(error, "Lỗi khi đăng sản phẩm lên Discord.");
  }
}
