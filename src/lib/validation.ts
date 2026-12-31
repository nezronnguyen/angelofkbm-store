import { z } from "zod";

export const signupSchema = z.object({
  name: z.string().trim().min(2, "Họ tên cần ít nhất 2 ký tự").max(80),
  email: z.string().trim().email("Vui lòng nhập địa chỉ email hợp lệ").max(160),
  password: z
    .string()
    .min(8, "Mật khẩu cần ít nhất 8 ký tự")
    .max(128),
  discordUsername: z.string().trim().max(64).optional().or(z.literal("")),
});

export const createOrderSchema = z.object({
  customerName: z.string().trim().min(2, "Vui lòng nhập họ tên hợp lệ").max(100),
  customerEmail: z.string().trim().email("Vui lòng nhập email hợp lệ").max(160),
  discordUsername: z.string().trim().max(64).optional().or(z.literal("")),
  paymentMethod: z.enum([
    "MANUAL_BANK_TRANSFER",
    "PAYMENT_GATEWAY",
    "DISCORD_TICKET",
    "FREE",
  ]),
  transferReference: z.string().trim().max(120).optional().or(z.literal("")),
  discountCode: z.string().trim().max(40).optional().or(z.literal("")),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        slug: z.string().min(1).optional(),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .min(1, "Giỏ hàng của bạn đang trống")
    .max(25),
});

export const createReviewSchema = z.object({
  productId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(2, "Tiêu đề đánh giá quá ngắn").max(120),
  comment: z.string().trim().min(8, "Nội dung đánh giá cần ít nhất 8 ký tự").max(1500),
});

export const createTicketSchema = z.object({
  email: z.string().trim().email("Vui lòng nhập email hợp lệ").max(160),
  discordUsername: z.string().trim().max(64).optional().or(z.literal("")),
  subject: z.string().trim().min(4, "Tiêu đề cần ít nhất 4 ký tự").max(160),
  category: z.string().trim().min(2).max(60),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  message: z.string().trim().min(12, "Nội dung chi tiết cần ít nhất 12 ký tự").max(3000),
});

export const adminProductSchema = z.object({
  name: z.string().trim().min(3).max(140),
  slug: z.string().trim().min(3).max(140).optional(),
  shortDescription: z.string().trim().min(10).max(320),
  description: z.string().trim().min(20).max(10000),
  marketplace: z.enum([
    "FIVEM",
    "MINECRAFT",
    "ROBLOX",
    "DISCORD_STORE",
    "SERVICES",
    "DIGITAL",
  ]),
  categoryId: z.string().min(1),
  priceCents: z.number().int().min(0).max(50_000_000),
  compareAtCents: z.number().int().min(0).max(50_000_000).nullable().optional(),
  isFree: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  isTrending: z.boolean().default(false),
  isDiscordExclusive: z.boolean().default(false),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("PUBLISHED"),
  creatorName: z.string().trim().min(2).max(80).default("ANGELOFBKM Studio"),
  thumbnailUrl: z.string().trim().min(1).max(500),
  galleryUrls: z.array(z.string().trim().max(500)).default([]),
  tags: z.array(z.string().trim().max(40)).default([]),
  frameworks: z.array(z.string().trim().max(40)).default([]),
  compatibility: z.array(z.string().trim().max(60)).default([]),
  features: z.array(z.string().trim().max(240)).default([]),
  requirements: z.array(z.string().trim().max(240)).default([]),
  installSteps: z.array(z.string().trim().max(320)).default([]),
  version: z.string().trim().max(32).default("1.0.0"),
  fileKey: z.string().trim().max(300).nullable().optional(),
  fileSizeLabel: z.string().trim().max(40).nullable().optional(),
  estimatedDelivery: z.string().trim().max(120).nullable().optional(),
  discordPurchaseUrl: z.string().trim().max(300).nullable().optional(),
  discordTicketUrl: z.string().trim().max(300).nullable().optional(),
  purchaseInstructions: z.string().trim().max(1000).nullable().optional(),
});

export const adminDiscountSchema = z.object({
  code: z.string().trim().min(3).max(32).transform((v) => v.toUpperCase()),
  description: z.string().trim().max(200).optional().or(z.literal("")),
  type: z.enum(["PERCENTAGE", "FIXED_CENTS"]),
  value: z.number().int().min(1).max(100000),
  minOrderCents: z.number().int().min(0).default(0),
  maxUses: z.number().int().min(1).nullable().optional(),
  active: z.boolean().default(true),
});

export const adminSiteConfigSchema = z.object({
  siteName: z.string().trim().min(2).max(80),
  slogan: z.string().trim().min(4).max(160),
  announcementText: z.string().trim().max(240).nullable().optional(),
  announcementActive: z.boolean(),
  discordInviteUrl: z.string().trim().url().max(300),
  discordTicketUrl: z.string().trim().url().max(300),
  discordWebhookEnabled: z.boolean(),
  notifyNewOrder: z.boolean(),
  notifyPaymentVerified: z.boolean(),
  notifySupportTicket: z.boolean(),
  notifyDelivery: z.boolean(),
  manualBankName: z.string().trim().max(120).nullable().optional(),
  manualBankAccountName: z.string().trim().max(120).nullable().optional(),
  manualBankAccountNumber: z.string().trim().max(120).nullable().optional(),
  manualBankInstructions: z.string().trim().max(1000).nullable().optional(),
});
