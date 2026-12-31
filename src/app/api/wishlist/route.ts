import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";
import { dbErrorResponse, parseJsonBody } from "@/lib/api-utils";

const wishlistBodySchema = z.object({
  productId: z.string().min(1),
});

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ items: [], databaseConnected: false });
  }
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
  }

  try {
    const items = await prisma.wishlist.findMany({
      where: { userId: user.id },
      include: {
        product: {
          include: { category: { select: { name: true, slug: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ items, databaseConnected: true });
  } catch (error) {
    console.error("[GET /api/wishlist]", error);
    return dbErrorResponse(error, "Không thể tải danh sách yêu thích.");
  }
}

export async function POST(request: Request) {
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

  const raw = await parseJsonBody(request);
  if (!raw.ok) {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const parsed = wishlistBodySchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Mã sản phẩm không hợp lệ." }, { status: 400 });
  }

  try {
    const item = await prisma.wishlist.upsert({
      where: {
        userId_productId: {
          userId: user.id,
          productId: parsed.data.productId,
        },
      },
      update: {},
      create: {
        userId: user.id,
        productId: parsed.data.productId,
      },
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/wishlist]", error);
    return dbErrorResponse(error, "Không thể lưu sản phẩm yêu thích.");
  }
}

export async function DELETE(request: Request) {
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

  const { searchParams } = new URL(request.url);
  const productId = searchParams.get("productId");
  if (!productId) {
    return NextResponse.json({ error: "Thiếu mã sản phẩm." }, { status: 400 });
  }

  try {
    await prisma.wishlist.deleteMany({
      where: { userId: user.id, productId },
    });

    return NextResponse.json({ removed: true });
  } catch (error) {
    console.error("[DELETE /api/wishlist]", error);
    return dbErrorResponse(error, "Không thể xóa sản phẩm khỏi yêu thích.");
  }
}
