import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  SEED_CATEGORIES,
  SEED_DISCOUNTS,
  SEED_PRODUCTS,
  SEED_REVIEWS,
} from "../src/lib/catalog-seed";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding ANGELOFKBM STORE PostgreSQL database...");

  // 1. SiteConfig
  await prisma.siteConfig.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      siteName: "ANGELOFKBM STORE",
      slogan: "YOUR WORLD. YOUR GAME. YOUR EXPERIENCE.",
      announcementText:
        "Launch Season: Use code ANGEL15 for 15% off eligible orders over $15.",
      announcementActive: true,
      discordInviteUrl:
        process.env.NEXT_PUBLIC_DISCORD_INVITE || "https://discord.gg/angelofkbm",
      discordTicketUrl:
        process.env.NEXT_PUBLIC_DISCORD_TICKET_URL ||
        "https://discord.gg/angelofkbm",
      discordWebhookEnabled: Boolean(process.env.DISCORD_WEBHOOK_URL),
      manualBankName: process.env.MANUAL_BANK_NAME || null,
      manualBankAccountName: process.env.MANUAL_BANK_ACCOUNT_NAME || null,
      manualBankAccountNumber: process.env.MANUAL_BANK_ACCOUNT_NUMBER || null,
      manualBankInstructions:
        "Include your exact Order ID (e.g. AKBM-YYYYMMDD-XXXXXX) in the bank transfer note, then submit your transfer reference or open a Discord verification ticket.",
    },
  });

  // 2. Categories
  for (const cat of SEED_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        marketplace: cat.marketplace,
        description: cat.description,
        icon: cat.icon,
        sortOrder: cat.sortOrder,
      },
      create: {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        marketplace: cat.marketplace,
        description: cat.description,
        icon: cat.icon,
        sortOrder: cat.sortOrder,
      },
    });
  }

  // 3. Products
  for (const prod of SEED_PRODUCTS) {
    await prisma.product.upsert({
      where: { slug: prod.slug },
      update: {
        name: prod.name,
        shortDescription: prod.shortDescription,
        description: prod.description,
        marketplace: prod.marketplace,
        categoryId: prod.categoryId,
        priceCents: prod.priceCents,
        compareAtCents: prod.compareAtCents,
        discountPercent: prod.discountPercent,
        isFree: prod.isFree,
        isFeatured: prod.isFeatured,
        isTrending: prod.isTrending,
        isDiscordExclusive: prod.isDiscordExclusive,
        status: prod.status,
        creatorName: prod.creatorName,
        creatorVerified: prod.creatorVerified,
        ratingAvg: prod.ratingAvg,
        ratingCount: prod.ratingCount,
        salesCount: prod.salesCount,
        downloadCount: prod.downloadCount,
        thumbnailUrl: prod.thumbnailUrl,
        galleryUrls: prod.galleryUrls,
        tags: prod.tags,
        frameworks: prod.frameworks,
        compatibility: prod.compatibility,
        features: prod.features,
        requirements: prod.requirements,
        installSteps: prod.installSteps,
        version: prod.version,
        fileKey: prod.fileKey,
        fileSizeLabel: prod.fileSizeLabel,
        estimatedDelivery: prod.estimatedDelivery,
        discordPurchaseUrl: prod.discordPurchaseUrl,
        discordTicketUrl: prod.discordTicketUrl,
        purchaseInstructions: prod.purchaseInstructions,
      },
      create: {
        id: prod.id,
        slug: prod.slug,
        name: prod.name,
        shortDescription: prod.shortDescription,
        description: prod.description,
        marketplace: prod.marketplace,
        categoryId: prod.categoryId,
        priceCents: prod.priceCents,
        compareAtCents: prod.compareAtCents,
        discountPercent: prod.discountPercent,
        isFree: prod.isFree,
        isFeatured: prod.isFeatured,
        isTrending: prod.isTrending,
        isDiscordExclusive: prod.isDiscordExclusive,
        status: prod.status,
        creatorName: prod.creatorName,
        creatorVerified: prod.creatorVerified,
        ratingAvg: prod.ratingAvg,
        ratingCount: prod.ratingCount,
        salesCount: prod.salesCount,
        downloadCount: prod.downloadCount,
        thumbnailUrl: prod.thumbnailUrl,
        galleryUrls: prod.galleryUrls,
        tags: prod.tags,
        frameworks: prod.frameworks,
        compatibility: prod.compatibility,
        features: prod.features,
        requirements: prod.requirements,
        installSteps: prod.installSteps,
        version: prod.version,
        fileKey: prod.fileKey,
        fileSizeLabel: prod.fileSizeLabel,
        estimatedDelivery: prod.estimatedDelivery,
        discordPurchaseUrl: prod.discordPurchaseUrl,
        discordTicketUrl: prod.discordTicketUrl,
        purchaseInstructions: prod.purchaseInstructions,
      },
    });
  }

  // 4. Reviews
  for (const rev of SEED_REVIEWS) {
    await prisma.review.upsert({
      where: { id: rev.id },
      update: {},
      create: {
        id: rev.id,
        productId: rev.productId,
        authorName: rev.authorName,
        rating: rev.rating,
        title: rev.title,
        comment: rev.comment,
        isVerifiedPurchase: rev.isVerifiedPurchase,
        status: "PUBLISHED",
        createdAt: new Date(rev.createdAt),
      },
    });
  }

  // 5. Discounts
  for (const disc of SEED_DISCOUNTS) {
    await prisma.discount.upsert({
      where: { code: disc.code },
      update: {},
      create: {
        code: disc.code,
        description: disc.description,
        type: disc.type,
        value: disc.value,
        minOrderCents: disc.minOrderCents,
        maxUses: disc.maxUses,
        active: disc.active,
      },
    });
  }

  // 6. Optional initial Admin User (only if ADMIN_SEED_PASSWORD is set)
  const adminEmail =
    process.env.ADMIN_SEED_EMAIL?.trim().toLowerCase() ||
    "admin@angelofkbm.store";
  const adminPassword = process.env.ADMIN_SEED_PASSWORD?.trim();

  if (adminPassword && adminPassword.length >= 10) {
    const hash = await bcrypt.hash(adminPassword, 12);
    await prisma.user.upsert({
      where: { email: adminEmail },
      update: { role: "ADMIN" },
      create: {
        email: adminEmail,
        name: "ANGELOFKBM Admin",
        passwordHash: hash,
        role: "ADMIN",
      },
    });
    console.log(`Bootstrap admin ensured for ${adminEmail}`);
  } else {
    console.log(
      "Skipping admin bootstrap (set ADMIN_SEED_PASSWORD >= 10 chars in .env to create initial admin)."
    );
  }

  console.log("Seed completed successfully.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
