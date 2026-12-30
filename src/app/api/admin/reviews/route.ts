import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";

const patchReviewSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["PUBLISHED", "HIDDEN"]),
});

export async function GET() {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  const reviews = await prisma.review.findMany({
    include: { product: { select: { name: true, slug: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return NextResponse.json({ reviews });
}

export async function PATCH(request: Request) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  const parsed = patchReviewSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review update." }, { status: 400 });
  }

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
}

export async function DELETE(request: Request) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: authResult.status });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id." }, { status: 400 });

  await prisma.review.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
