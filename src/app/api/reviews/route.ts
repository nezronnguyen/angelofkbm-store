import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";
import { createReviewSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { dbErrorResponse, parseJsonBody } from "@/lib/api-utils";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`review:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Bạn thao tác quá nhanh. Vui lòng thử lại sau giây lát." },
      { status: 429 }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Cần kết nối cơ sở dữ liệu PostgreSQL để đăng đánh giá." },
      { status: 503 }
    );
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { error: "Vui lòng đăng nhập để viết đánh giá sản phẩm." },
      { status: 401 }
    );
  }

  try {
    const raw = await parseJsonBody(request);
    if (!raw.ok) {
      return NextResponse.json(
        { error: "Dữ liệu đánh giá không hợp lệ." },
        { status: 400 }
      );
    }

    const parsed = createReviewSchema.safeParse(raw.data);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Nội dung đánh giá không hợp lệ.",
        },
        { status: 400 }
      );
    }

    const product = await prisma.product.findUnique({
      where: { id: parsed.data.productId },
      select: { id: true },
    });
    if (!product) {
      return NextResponse.json(
        { error: "Không tìm thấy sản phẩm." },
        { status: 404 }
      );
    }

    const paidOrder = await prisma.order.findFirst({
      where: {
        userId: user.id,
        status: "COMPLETED",
        items: { some: { productId: product.id } },
      },
      select: { id: true },
    });

    const review = await prisma.review.create({
      data: {
        productId: product.id,
        userId: user.id,
        authorName: user.discordUsername || user.name || "Khách Hàng Studio",
        rating: parsed.data.rating,
        title: parsed.data.title,
        comment: parsed.data.comment,
        isVerifiedPurchase: Boolean(paidOrder),
        status: "PUBLISHED",
      },
    });

    const agg = await prisma.review.aggregate({
      where: { productId: product.id, status: "PUBLISHED" },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await prisma.product.update({
      where: { id: product.id },
      data: {
        ratingAvg: Number((agg._avg.rating || 0).toFixed(1)),
        ratingCount: agg._count.rating,
      },
    });

    return NextResponse.json({ review }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/reviews]", error);
    return dbErrorResponse(error, "Không thể đăng đánh giá lúc này.");
  }
}
