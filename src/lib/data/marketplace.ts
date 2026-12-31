import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import {
  SEED_CATEGORIES,
  SEED_PRODUCTS,
  SEED_REVIEWS,
} from "@/lib/catalog-seed";
import {
  getPublicDiscordInvite,
  getPublicDiscordTicketUrl,
  isDiscordOAuthConfigured,
} from "@/lib/discord/client";
import { getPaymentConfiguration } from "@/lib/payments/gateway";
import type {
  CategoryDTO,
  MarketplaceSectionKey,
  ProductDTO,
  PublicSiteConfig,
  ReviewDTO,
  StoreFilterParams,
} from "@/types/marketplace";

function mapDbProductToDTO(p: {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  description: string;
  marketplace: string;
  categoryId: string;
  category: { name: string; slug: string };
  priceCents: number;
  compareAtCents: number | null;
  discountPercent: number;
  isFree: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  isDiscordExclusive: boolean;
  status: string;
  creatorName: string;
  creatorVerified: boolean;
  ratingAvg: number;
  ratingCount: number;
  salesCount: number;
  downloadCount: number;
  thumbnailUrl: string;
  galleryUrls: string[];
  tags: string[];
  frameworks: string[];
  compatibility: string[];
  features: string[];
  requirements: string[];
  installSteps: string[];
  version: string;
  fileKey: string | null;
  fileSizeLabel: string | null;
  estimatedDelivery: string | null;
  discordPurchaseUrl: string | null;
  discordTicketUrl: string | null;
  purchaseInstructions: string | null;
  createdAt: Date;
  reviews?: Array<{
    id: string;
    productId: string;
    authorName: string;
    rating: number;
    title: string | null;
    comment: string;
    isVerifiedPurchase: boolean;
    createdAt: Date;
  }>;
}): ProductDTO {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    shortDescription: p.shortDescription,
    description: p.description,
    marketplace: p.marketplace as MarketplaceSectionKey,
    categoryId: p.categoryId,
    categoryName: p.category.name,
    categorySlug: p.category.slug,
    priceCents: p.priceCents,
    compareAtCents: p.compareAtCents,
    discountPercent: p.discountPercent,
    isFree: p.isFree,
    isFeatured: p.isFeatured,
    isTrending: p.isTrending,
    isDiscordExclusive: p.isDiscordExclusive,
    status: p.status as ProductDTO["status"],
    creatorName: p.creatorName,
    creatorVerified: p.creatorVerified,
    ratingAvg: p.ratingAvg,
    ratingCount: p.ratingCount,
    salesCount: p.salesCount,
    downloadCount: p.downloadCount,
    thumbnailUrl: p.thumbnailUrl,
    galleryUrls: p.galleryUrls,
    tags: p.tags,
    frameworks: p.frameworks,
    compatibility: p.compatibility,
    features: p.features,
    requirements: p.requirements,
    installSteps: p.installSteps,
    version: p.version,
    fileKey: p.fileKey,
    fileSizeLabel: p.fileSizeLabel,
    estimatedDelivery: p.estimatedDelivery,
    discordPurchaseUrl: p.discordPurchaseUrl,
    discordTicketUrl: p.discordTicketUrl,
    purchaseInstructions: p.purchaseInstructions,
    createdAt: p.createdAt.toISOString(),
    reviews: p.reviews?.map((r) => ({
      id: r.id,
      productId: r.productId,
      authorName: r.authorName,
      rating: r.rating,
      title: r.title,
      comment: r.comment,
      isVerifiedPurchase: r.isVerifiedPurchase,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

function filterSeedProducts(filters: StoreFilterParams = {}): ProductDTO[] {
  let list = [...SEED_PRODUCTS].filter((p) => p.status === "PUBLISHED");

  if (filters.marketplace) {
    list = list.filter((p) => p.marketplace === filters.marketplace);
  }
  if (filters.category && filters.category !== "all") {
    const c = filters.category.toLowerCase();
    list = list.filter(
      (p) =>
        p.categorySlug.toLowerCase() === c ||
        p.categoryName.toLowerCase() === c ||
        p.categoryId === filters.category
    );
  }
  if (filters.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)) ||
        p.frameworks.some((f) => f.toLowerCase().includes(q))
    );
  }
  if (filters.framework && filters.framework !== "all") {
    const fw = filters.framework.toLowerCase();
    list = list.filter(
      (p) =>
        p.frameworks.some((f) => f.toLowerCase() === fw) ||
        p.compatibility.some((c) => c.toLowerCase().includes(fw))
    );
  }
  if (filters.compatibility && filters.compatibility !== "all") {
    const comp = filters.compatibility.toLowerCase();
    list = list.filter(
      (p) =>
        p.compatibility.some((c) => c.toLowerCase().includes(comp)) ||
        p.frameworks.some((f) => f.toLowerCase() === comp)
    );
  }
  if (filters.pricing === "free") {
    list = list.filter((p) => p.isFree || p.priceCents === 0);
  } else if (filters.pricing === "paid") {
    list = list.filter((p) => !p.isFree && p.priceCents > 0);
  }
  if (typeof filters.minRating === "number" && filters.minRating > 0) {
    list = list.filter((p) => p.ratingAvg >= filters.minRating!);
  }
  if (typeof filters.maxPriceCents === "number" && filters.maxPriceCents >= 0) {
    list = list.filter((p) => p.priceCents <= filters.maxPriceCents!);
  }

  switch (filters.sort) {
    case "popular":
      list.sort((a, b) => b.salesCount + b.downloadCount - (a.salesCount + a.downloadCount));
      break;
    case "price_asc":
      list.sort((a, b) => a.priceCents - b.priceCents);
      break;
    case "price_desc":
      list.sort((a, b) => b.priceCents - a.priceCents);
      break;
    case "rating":
      list.sort((a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount);
      break;
    case "newest":
    default:
      list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      break;
  }

  return list;
}

export async function getProducts(
  filters: StoreFilterParams = {}
): Promise<ProductDTO[]> {
  if (isDatabaseConfigured()) {
    try {
      const dbProducts = await prisma.product.findMany({
        where: {
          status: "PUBLISHED",
          ...(filters.marketplace ? { marketplace: filters.marketplace } : {}),
        },
        include: {
          category: { select: { name: true, slug: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      if (dbProducts.length > 0) {
        let mapped = dbProducts.map(mapDbProductToDTO);

        if (filters.category && filters.category !== "all") {
          const c = filters.category.toLowerCase();
          mapped = mapped.filter(
            (p) =>
              p.categorySlug.toLowerCase() === c ||
              p.categoryName.toLowerCase() === c ||
              p.categoryId === filters.category
          );
        }
        if (filters.search?.trim()) {
          const q = filters.search.trim().toLowerCase();
          mapped = mapped.filter(
            (p) =>
              p.name.toLowerCase().includes(q) ||
              p.shortDescription.toLowerCase().includes(q) ||
              p.categoryName.toLowerCase().includes(q) ||
              p.tags.some((t) => t.toLowerCase().includes(q)) ||
              p.frameworks.some((f) => f.toLowerCase().includes(q))
          );
        }
        if (filters.framework && filters.framework !== "all") {
          const fw = filters.framework.toLowerCase();
          mapped = mapped.filter(
            (p) =>
              p.frameworks.some((f) => f.toLowerCase() === fw) ||
              p.compatibility.some((c) => c.toLowerCase().includes(fw))
          );
        }
        if (filters.compatibility && filters.compatibility !== "all") {
          const comp = filters.compatibility.toLowerCase();
          mapped = mapped.filter(
            (p) =>
              p.compatibility.some((c) => c.toLowerCase().includes(comp)) ||
              p.frameworks.some((f) => f.toLowerCase() === comp)
          );
        }
        if (filters.pricing === "free") {
          mapped = mapped.filter((p) => p.isFree || p.priceCents === 0);
        } else if (filters.pricing === "paid") {
          mapped = mapped.filter((p) => !p.isFree && p.priceCents > 0);
        }
        if (typeof filters.minRating === "number" && filters.minRating > 0) {
          mapped = mapped.filter((p) => p.ratingAvg >= filters.minRating!);
        }
        if (
          typeof filters.maxPriceCents === "number" &&
          filters.maxPriceCents >= 0
        ) {
          mapped = mapped.filter((p) => p.priceCents <= filters.maxPriceCents!);
        }

        switch (filters.sort) {
          case "popular":
            mapped.sort(
              (a, b) =>
                b.salesCount + b.downloadCount - (a.salesCount + a.downloadCount)
            );
            break;
          case "price_asc":
            mapped.sort((a, b) => a.priceCents - b.priceCents);
            break;
          case "price_desc":
            mapped.sort((a, b) => b.priceCents - a.priceCents);
            break;
          case "rating":
            mapped.sort(
              (a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount
            );
            break;
          case "newest":
          default:
            mapped.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
            break;
        }
        return mapped;
      }
    } catch {
      // Fall back to curated catalog when PostgreSQL is unreachable
    }
  }

  return filterSeedProducts(filters);
}

export async function getProductBySlug(
  slug: string
): Promise<ProductDTO | null> {
  if (isDatabaseConfigured()) {
    try {
      const dbProduct = await prisma.product.findUnique({
        where: { slug },
        include: {
          category: { select: { name: true, slug: true } },
          reviews: {
            where: { status: "PUBLISHED" },
            orderBy: { createdAt: "desc" },
          },
        },
      });
      if (dbProduct && dbProduct.status === "PUBLISHED") {
        return mapDbProductToDTO(dbProduct);
      }
    } catch {
      // Fallback
    }
  }

  const found = SEED_PRODUCTS.find((p) => p.slug === slug);
  if (!found) return null;
  return {
    ...found,
    reviews: SEED_REVIEWS.filter((r) => r.productId === found.id),
  };
}

export async function getRelatedProducts(
  product: ProductDTO,
  limit = 4
): Promise<ProductDTO[]> {
  const all = await getProducts({ marketplace: product.marketplace });
  const sameCategory = all.filter(
    (p) => p.id !== product.id && p.categoryId === product.categoryId
  );
  const otherInMarket = all.filter(
    (p) => p.id !== product.id && p.categoryId !== product.categoryId
  );
  return [...sameCategory, ...otherInMarket].slice(0, limit);
}

export async function getCategories(
  marketplace?: MarketplaceSectionKey
): Promise<CategoryDTO[]> {
  if (isDatabaseConfigured()) {
    try {
      const dbCats = await prisma.category.findMany({
        where: marketplace ? { marketplace } : undefined,
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: {
          _count: {
            select: { products: { where: { status: "PUBLISHED" } } },
          },
        },
      });
      if (dbCats.length > 0) {
        return dbCats.map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          marketplace: c.marketplace as MarketplaceSectionKey,
          description: c.description,
          icon: c.icon,
          sortOrder: c.sortOrder,
          productCount: c._count.products,
        }));
      }
    } catch {
      // Fallback
    }
  }

  return SEED_CATEGORIES.filter(
    (c) => !marketplace || c.marketplace === marketplace
  ).map((c) => ({
    ...c,
    productCount: SEED_PRODUCTS.filter((p) => p.categoryId === c.id).length,
  }));
}

export async function getFeaturedReviews(limit = 6): Promise<
  Array<ReviewDTO & { productName?: string; productSlug?: string }>
> {
  if (isDatabaseConfigured()) {
    try {
      const rows = await prisma.review.findMany({
        where: { status: "PUBLISHED", rating: { gte: 4 } },
        include: { product: { select: { name: true, slug: true } } },
        orderBy: { createdAt: "desc" },
        take: limit,
      });
      if (rows.length > 0) {
        return rows.map((r) => ({
          id: r.id,
          productId: r.productId,
          authorName: r.authorName,
          rating: r.rating,
          title: r.title,
          comment: r.comment,
          isVerifiedPurchase: r.isVerifiedPurchase,
          createdAt: r.createdAt.toISOString(),
          productName: r.product.name,
          productSlug: r.product.slug,
        }));
      }
    } catch {
      // Fallback
    }
  }

  return SEED_REVIEWS.slice(0, limit).map((r) => {
    const product = SEED_PRODUCTS.find((p) => p.id === r.productId);
    return {
      ...r,
      productName: product?.name,
      productSlug: product?.slug,
    };
  });
}

export async function getPublicSiteConfig(): Promise<PublicSiteConfig> {
  const payment = getPaymentConfiguration();
  let dbConnected = false;

  if (isDatabaseConfigured()) {
    try {
      const cfg = await prisma.siteConfig.findUnique({
        where: { id: "default" },
      });
      dbConnected = true;
      if (cfg) {
        const bankName = cfg.manualBankName || payment.manualBankName;
        const accountName =
          cfg.manualBankAccountName || payment.manualBankAccountName;
        const accountNumber =
          cfg.manualBankAccountNumber || payment.manualBankAccountNumber;

        return {
          siteName: cfg.siteName,
          slogan: cfg.slogan,
          announcementText: cfg.announcementText,
          announcementActive: cfg.announcementActive,
          discordInviteUrl: cfg.discordInviteUrl || getPublicDiscordInvite(),
          discordTicketUrl: cfg.discordTicketUrl || getPublicDiscordTicketUrl(),
          manualBankConfigured: Boolean(
            bankName && accountName && accountNumber
          ),
          manualBankName: bankName,
          manualBankAccountName: accountName,
          manualBankAccountNumber: accountNumber,
          manualBankInstructions: cfg.manualBankInstructions,
          paymentGatewayConfigured: payment.gatewayConfigured,
          discordOAuthConfigured: isDiscordOAuthConfigured(),
          databaseConnected: true,
        };
      }
    } catch {
      dbConnected = false;
    }
  }

  return {
    siteName: "ANGELOFBKM STUDIO",
    slogan: "DREAM • CREATE • GROW",
    announcementText:
      "Chào mừng đến với ANGELOFBKM STUDIO — Hỗ trợ 24/24 qua Discord Ticket & Thanh toán VietQR tự động!",
    announcementActive: true,
    discordInviteUrl: getPublicDiscordInvite(),
    discordTicketUrl: getPublicDiscordTicketUrl(),
    manualBankConfigured: payment.manualBankConfigured,
    manualBankName: payment.manualBankName,
    manualBankAccountName: payment.manualBankAccountName,
    manualBankAccountNumber: payment.manualBankAccountNumber,
    manualBankInstructions:
      "Vui lòng ghi đúng Mã Đơn Hàng (AOBKM-YYYYMMDD-XXXXXX) vào nội dung chuyển khoản, sau đó mở Ticket Discord để được xác nhận ngay lập tức.",
    paymentGatewayConfigured: payment.gatewayConfigured,
    discordOAuthConfigured: isDiscordOAuthConfigured(),
    databaseConnected: dbConnected,
  };
}
