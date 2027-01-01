import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import { adminProductSchema } from "@/lib/validation";
import { slugify } from "@/lib/utils";
import { publishProductToDiscordBot } from "@/lib/discord/client";
import { publishProductDirectlyToDiscord } from "@/lib/discord/studio";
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
    // Auto-resolve or create category if admin cleared demo categories
    let resolvedCategoryId = d.categoryId?.trim() || "";
    if (resolvedCategoryId) {
      const exists = await prisma.category.findUnique({
        where: { id: resolvedCategoryId },
        select: { id: true },
      });
      if (!exists) resolvedCategoryId = "";
    }
    if (!resolvedCategoryId) {
      const fallbackExisting = await prisma.category.findFirst({
        where: { marketplace: d.marketplace },
        orderBy: { sortOrder: "asc" },
        select: { id: true },
      });
      if (fallbackExisting) {
        resolvedCategoryId = fallbackExisting.id;
      } else {
        const defaultNames: Record<string, { name: string; slug: string }> = {
          FIVEM: { name: "FiveM Resources", slug: "fivem-resources" },
          MINECRAFT: { name: "Minecraft Modpack", slug: "minecraft-modpack" },
          ROBLOX: { name: "Dịch Vụ Cày Thuê", slug: "dich-vu-cay-thue" },
          DISCORD_STORE: { name: "Discord Bot & Store", slug: "discord-bot-store" },
          SERVICES: { name: "Dịch Vụ Thiết Kế", slug: "dich-vu-thiet-ke" },
          DIGITAL: { name: "Sản Phẩm Số", slug: "san-pham-so" },
        };
        const meta = defaultNames[d.marketplace] || {
          name: "Gian Hàng Chung",
          slug: "gian-hang-chung",
        };
        const createdCat = await prisma.category.upsert({
          where: { slug: meta.slug },
          update: {},
          create: {
            name: meta.name,
            slug: meta.slug,
            marketplace: d.marketplace,
            description: `Danh mục ${meta.name} của ANGELOFBKM STUDIO`,
          },
          select: { id: true },
        });
        resolvedCategoryId = createdCat.id;
      }
    }

    // Ensure unique slug if a product with the same title already exists
    let finalSlug = slug;
    const slugTaken = await prisma.product.findUnique({
      where: { slug: finalSlug },
      select: { id: true },
    });
    if (slugTaken) {
      finalSlug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    }

    const product = await prisma.product.create({
      data: {
        name: d.name,
        slug: finalSlug,
        shortDescription: d.shortDescription,
        description: d.description,
        marketplace: d.marketplace,
        categoryId: resolvedCategoryId,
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

    let discordPublish: {
      ok: boolean;
      postUrl?: string;
      roomName?: string;
      error?: string;
    } | null = null;

    if (product.status === "PUBLISHED" && d.publishToDiscord !== false) {
      // 1. Direct 24/7 Discord REST API v10 publish straight into the matching Gian Hàng room
      const directResult = await publishProductDirectlyToDiscord({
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
        discordRoomKey: d.discordRoomKey || "auto",
      });

      discordPublish = directResult;

      if (directResult.ok && directResult.postUrl) {
        await prisma.product
          .update({
            where: { id: product.id },
            data: { discordPurchaseUrl: directResult.postUrl },
          })
          .catch(() => null);
        product.discordPurchaseUrl = directResult.postUrl;
      } else {
        // Fallback to local bot tunnel bridge if direct REST failed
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
    }

    return NextResponse.json({ product, discordPublish }, { status: 201 });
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
