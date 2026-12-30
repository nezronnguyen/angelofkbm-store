import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";
import { createReviewSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`review:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Try again shortly." },
      { status: 429 }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database connection required to submit reviews." },
      { status: 503 }
    );
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in to leave a product review." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const parsed = createReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid review payload." },
        { status: 400 }
      );
    }

    const product = await prisma.product.findUnique({
      where: { id: parsed.data.productId },
      select: { id: true },
    });
    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    // Verify whether this user owns a verified paid order containing this product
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
        authorName: user.discordUsername || user.name || "Verified Member",
        rating: parsed.data.rating,
        title: parsed.data.title,
        comment: parsed.data.comment,
        isVerifiedPurchase: Boolean(paidOrder),
        status: "PUBLISHED",
      },
    });

    // Recompute aggregate rating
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
    return NextResponse.json(
      { error: "Unable to publish review." },
      { status: 500 }
    );
  }
}
