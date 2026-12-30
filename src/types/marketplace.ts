export type MarketplaceSectionKey =
  | "FIVEM"
  | "MINECRAFT"
  | "ROBLOX"
  | "DISCORD_STORE"
  | "SERVICES"
  | "DIGITAL";

export type ProductStatusKey = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export interface CategoryDTO {
  id: string;
  name: string;
  slug: string;
  marketplace: MarketplaceSectionKey;
  description: string | null;
  icon: string | null;
  sortOrder: number;
  productCount?: number;
}

export interface ReviewDTO {
  id: string;
  productId: string;
  authorName: string;
  rating: number;
  title: string | null;
  comment: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
}

export interface ProductDTO {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  description: string;
  marketplace: MarketplaceSectionKey;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  priceCents: number;
  compareAtCents: number | null;
  discountPercent: number;
  isFree: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  isDiscordExclusive: boolean;
  status: ProductStatusKey;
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
  createdAt: string;
  reviews?: ReviewDTO[];
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  categoryName: string;
  marketplace: MarketplaceSectionKey;
  thumbnailUrl: string;
  priceCents: number;
  compareAtCents: number | null;
  isFree: boolean;
  quantity: number;
}

export interface StoreFilterParams {
  marketplace?: MarketplaceSectionKey;
  category?: string;
  search?: string;
  framework?: string;
  compatibility?: string;
  pricing?: "all" | "free" | "paid";
  minRating?: number;
  maxPriceCents?: number;
  sort?: "newest" | "popular" | "price_asc" | "price_desc" | "rating";
}

export interface PublicSiteConfig {
  siteName: string;
  slogan: string;
  announcementText: string | null;
  announcementActive: boolean;
  discordInviteUrl: string;
  discordTicketUrl: string;
  manualBankConfigured: boolean;
  manualBankName: string | null;
  manualBankAccountName: string | null;
  manualBankAccountNumber: string | null;
  manualBankInstructions: string | null;
  paymentGatewayConfigured: boolean;
  discordOAuthConfigured: boolean;
  databaseConnected: boolean;
}
