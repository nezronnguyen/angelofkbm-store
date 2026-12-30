import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import { adminProductSchema } from "@/lib/validation";
import { slugify } from "@/lib/utils";

export async function GET() {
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

  const products = await prisma.product.findMany({
    include: { category: { select: { id: true, name: true, slug: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ products });
}

export async function POST(request: Request) {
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

  const parsed = adminProductSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid product fields." },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const slug = d.slug ? slugify(d.slug) : slugify(d.name);
  const priceCents = d.isFree ? 0 : d.priceCents;
  const compareAtCents =
    d.compareAtCents && d.compareAtCents > priceCents ? d.compareAtCents : null;
  const discountPercent =
    compareAtCents && priceCents > 0
      ? Math.round(((compareAtCents - priceCents) / compareAtCents) * 100)
      : 0;

  try {
    const product = await prisma.product.create({
      data: {
        name: d.name,
        slug,
        shortDescription: d.shortDescription,
        description: d.description,
        marketplace: d.marketplace,
        categoryId: d.categoryId,
        priceCents,
        compareAtCents,
        discountPercent,
        isFree: d.isFree || priceCents === 0,
        isFeatured: d.isFeatured,
        isTrending: d.isTrending,
        isDiscordExclusive: d.isDiscordExclusive,
        status: d.status,
        creatorName: d.creatorName,
        thumbnailUrl: d.thumbnailUrl,
        galleryUrls: d.galleryUrls.length ? d.galleryUrls : [d.thumbnailUrl],
        tags: d.tags,
        frameworks: d.frameworks,
        compatibility: d.compatibility,
        features: d.features,
        requirements: d.requirements,
        installSteps: d.installSteps,
        version: d.version,
        fileKey: d.fileKey || null,
        fileSizeLabel: d.fileSizeLabel || null,
        estimatedDelivery: d.estimatedDelivery || null,
        discordPurchaseUrl: d.discordPurchaseUrl || null,
        discordTicketUrl: d.discordTicketUrl || null,
        purchaseInstructions: d.purchaseInstructions || null,
      },
      include: { category: { select: { name: true, slug: true } } },
    });
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/admin/products]", error);
    return NextResponse.json(
      { error: "Could not create product (slug may already exist)." },
      { status: 400 }
    );
  }
}
