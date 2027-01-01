import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/auth";
import {
  DISCORD_STOREFRONT_ROOMS,
  fetchDiscordStorefrontPosts,
} from "@/lib/discord/studio";
import { slugify } from "@/lib/utils";
import { dbErrorResponse } from "@/lib/api-utils";

export async function POST() {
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
    const posts = await fetchDiscordStorefrontPosts();
    if (posts.length === 0) {
      return NextResponse.json({
        importedCount: 0,
        skippedCount: 0,
        message: "Hiện chưa có bài đăng mới nào trong 7 phòng Gian Hàng Discord.",
      });
    }

    let importedCount = 0;
    let skippedCount = 0;

    for (const post of posts) {
      const baseSlug = slugify(post.name) || `discord-${post.externalId}`;
      const existing = await prisma.product.findFirst({
        where: {
          OR: [{ slug: baseSlug }, { discordPurchaseUrl: post.discordPostUrl }],
        },
        select: { id: true },
      });
      if (existing) {
        skippedCount++;
        continue;
      }

      const roomMeta =
        DISCORD_STOREFRONT_ROOMS.find((r) => r.key === post.roomKey) ||
        DISCORD_STOREFRONT_ROOMS[1];

      // Ensure matching category exists
      let category = await prisma.category.findFirst({
        where: {
          OR: [
            { slug: roomMeta.defaultCategorySlug },
            { marketplace: roomMeta.marketplace },
          ],
        },
      });
      if (!category) {
        category = await prisma.category.create({
          data: {
            name: roomMeta.labelVi.replace(/^[^\p{L}\p{N}]+/u, "").trim(),
            slug: roomMeta.defaultCategorySlug,
            marketplace: roomMeta.marketplace,
            description: `Đồng bộ tự động từ phòng Discord ${roomMeta.labelVi}`,
          },
        });
      }

      const shortDesc =
        post.description.length >= 10
          ? post.description.slice(0, 260)
          : `${post.name} — Đồng bộ trực tiếp từ gian hàng Discord ANGELOFBKM STUDIO.`;
      const fullDesc =
        post.description.length >= 20
          ? post.description
          : `${shortDesc}\n\nLiên hệ mở Ticket tại Discord ANGELOFBKM STUDIO để được tư vấn và cài đặt 24/7.`;

      await prisma.product.create({
        data: {
          name: post.name,
          slug: baseSlug,
          shortDescription: shortDesc,
          description: fullDesc,
          marketplace: roomMeta.marketplace,
          categoryId: category.id,
          priceCents: post.isFree ? 0 : post.priceCents,
          isFree: post.isFree,
          status: "PUBLISHED",
          creatorName: "ANGELOFBKM STUDIO",
          creatorVerified: true,
          thumbnailUrl: post.thumbnailUrl,
          galleryUrls: post.galleryUrls,
          tags: [post.roomKey, "discord-sync"],
          frameworks:
            roomMeta.marketplace === "FIVEM"
              ? ["QBCore", "QBOX", "ESX"]
              : roomMeta.marketplace === "MINECRAFT"
                ? ["Forge", "Fabric", "Paper"]
                : ["Discord"],
          discordPurchaseUrl: post.discordPostUrl,
          version: "1.0.0",
        },
      });
      importedCount++;
    }

    return NextResponse.json({
      importedCount,
      skippedCount,
      totalScanned: posts.length,
    });
  } catch (error) {
    console.error("[POST /api/admin/products/sync-discord]", error);
    return dbErrorResponse(error, "Không thể đồng bộ bài đăng từ Discord.");
  }
}
