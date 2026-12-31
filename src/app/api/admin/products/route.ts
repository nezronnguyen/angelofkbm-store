import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import { adminProductSchema } from "@/lib/validation";
import { slugify } from "@/lib/utils";
import { publishProductToDiscordBot } from "@/lib/discord/client";
import { dbErrorResponse, parseJsonBody } from "@/lib/api-utils";

export async function GET() {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json(
      { error: authResult.status === 401 ? "Vui lòng đăng nhập." : "Không có quyền quản trị." },
      { status: authResult.status }
    );
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Cơ sở dữ liệu chưa được cấu hình." }, { status: 503 });
  }

  try {
    const products = await prisma.product.findMany({
      include: { category: { select: { id: true, name: true, slug: true } } },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ products });
  } catch (error) {
    console.error("[GET /api/admin/products]", error);
    return dbErrorResponse(error, "Không thể tải danh sách sản phẩm.");
  }
}

export async function POST(request: Request) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json(
      { error: authResult.status === 401 ? "Vui lòng đăng nhập." : "Không có quyền quản trị." },
      { status: authResult.status }
    );
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Cơ sở dữ liệu chưa được cấu hình." }, { status: 503 });
  }

  const raw = await parseJsonBody(request);
  if (!raw.ok) {
    return NextResponse.json({ error: "Dữ liệu sản phẩm không hợp lệ." }, { status: 400 });
  }

  const parsed = adminProductSchema.safeParse(raw.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Thông tin sản phẩm chưa hợp lệ." },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const slug = (d.slug ? slugify(d.slug) : slugify(d.name)) || `sp-${Date.now()}`;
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

    if (product.status === "PUBLISHED") {
      await publishProductToDiscordBot({
        name: product.name,
        slug: product.slug,
        categorySlug: product.category.slug,
        marketplace: product.marketplace,
        description: product.shortDescription || product.description,
        priceCents: product.priceCents,
        isFree: product.isFree,
        thumbnailUrl: product.thumbnailUrl,
      });
    }

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/admin/products]", error);
    return dbErrorResponse(error, "Không thể tạo sản phẩm (tên hoặc đường dẫn slug có thể đã tồn tại).");
  }
}

export async function DELETE(request: Request) {
  const authResult = await requireAdminUser();
  if (!authResult.ok) {
    return NextResponse.json(
      { error: authResult.status === 401 ? "Vui lòng đăng nhập." : "Không có quyền quản trị." },
      { status: authResult.status }
    );
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Cơ sở dữ liệu chưa được cấu hình." }, { status: 503 });
  }

  const { searchParams } = new URL(request.url);
  if (searchParams.get("scope") !== "demo") {
    return NextResponse.json({ error: "Thiếu tham số scope=demo." }, { status: 400 });
  }

  try {
    const demoProducts = await prisma.product.findMany({
      where: { id: { startsWith: "prod-" } },
      select: { id: true },
    });
    let deletedCount = 0;
    let archivedCount = 0;

    for (const p of demoProducts) {
      try {
        await prisma.product.delete({ where: { id: p.id } });
        deletedCount++;
      } catch {
        await prisma.product.update({
          where: { id: p.id },
          data: { status: "ARCHIVED" },
        });
        archivedCount++;
      }
    }

    return NextResponse.json({ deletedCount, archivedCount });
  } catch (error) {
    return dbErrorResponse(error, "Không thể xóa danh sách sản phẩm mẫu.");
  }
}
