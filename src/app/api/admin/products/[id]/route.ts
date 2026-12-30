import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import { adminProductSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json(
      { error: authResult.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: authResult.status }
    );
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  const { id } = await context.params;
  const body = await request.json();

  // Support quick status toggle (Publish / Unpublish) or full product update
  if (
    Object.keys(body).length === 1 &&
    typeof body.status === "string" &&
    ["DRAFT", "PUBLISHED", "ARCHIVED"].includes(body.status)
  ) {
    const product = await prisma.product.update({
      where: { id },
      data: { status: body.status },
    });
    return NextResponse.json({ product });
  }

  const parsed = adminProductSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload." },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const updateData: Record<string, unknown> = { ...d };

  if (d.priceCents !== undefined || d.compareAtCents !== undefined) {
    const current = await prisma.product.findUnique({ where: { id } });
    if (!current) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }
    const price = d.isFree ? 0 : (d.priceCents ?? current.priceCents);
    const compare =
      d.compareAtCents !== undefined ? d.compareAtCents : current.compareAtCents;
    updateData.priceCents = price;
    updateData.isFree = d.isFree ?? price === 0;
    updateData.discountPercent =
      compare && compare > price && price > 0
        ? Math.round(((compare - price) / compare) * 100)
        : 0;
  }

  const product = await prisma.product.update({
    where: { id },
    data: updateData,
    include: { category: { select: { name: true, slug: true } } },
  });

  return NextResponse.json({ product });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json(
      { error: authResult.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: authResult.status }
    );
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  const { id } = await context.params;
  try {
    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch {
    // Archive instead if referenced by historical orders
    await prisma.product.update({
      where: { id },
      data: { status: "ARCHIVED" },
    });
    return NextResponse.json({
      archived: true,
      message: "Product had order history so it was archived instead of deleted.",
    });
  }
}
