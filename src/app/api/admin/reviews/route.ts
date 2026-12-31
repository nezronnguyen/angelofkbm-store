import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import { dbErrorResponse, parseJsonBody } from "@/lib/api-utils";

const patchReviewSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["PUBLISHED", "HIDDEN"]),
});

export async function GET() {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Không có quyền quản trị." }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Cơ sở dữ liệu chưa được cấu hình." }, { status: 503 });
  }

  try {
    const reviews = await prisma.review.findMany({
      include: { product: { select: { name: true, slug: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ reviews });
  } catch (error) {
    return dbErrorResponse(error, "Không thể tải danh sách đánh giá.");
  }
}

export async function PATCH(request: Request) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Không có quyền quản trị." }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Cơ sở dữ liệu chưa được cấu hình." }, { status: 503 });
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const parsed = patchReviewSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Cập nhật đánh giá không hợp lệ." }, { status: 400 });
  }

  try {
    const review = await prisma.review.update({
      where: { id: parsed.data.id },
      data: { status: parsed.data.status },
    });

    const agg = await prisma.review.aggregate({
      where: { productId: review.productId, status: "PUBLISHED" },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await prisma.product.update({
      where: { id: review.productId },
      data: {
        ratingAvg: Number((agg._avg.rating || 0).toFixed(1)),
        ratingCount: agg._count.rating,
      },
    });

    return NextResponse.json({ review });
  } catch (error) {
    return dbErrorResponse(error, "Không thể cập nhật đánh giá.");
  }
}

export async function DELETE(request: Request) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Không có quyền quản trị." }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Cơ sở dữ liệu chưa được cấu hình." }, { status: 503 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Thiếu mã đánh giá." }, { status: 400 });

  try {
    const deleted = await prisma.review.delete({ where: { id } });

    const agg = await prisma.review.aggregate({
      where: { productId: deleted.productId, status: "PUBLISHED" },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await prisma.product.update({
      where: { id: deleted.productId },
      data: {
        ratingAvg: Number((agg._avg.rating || 0).toFixed(1)),
        ratingCount: agg._count.rating,
      },
    });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    return dbErrorResponse(error, "Không thể xóa đánh giá.");
  }
}
