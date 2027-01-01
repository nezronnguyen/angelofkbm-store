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
  name: z
    .string()
    .trim()
    .min(2, "Tên sản phẩm cần ít nhất 2 ký tự")
    .max(140, "Tên sản phẩm tối đa 140 ký tự"),
  slug: z.string().trim().min(2).max(140).optional(),
  shortDescription: z
    .string()
    .trim()
    .min(2, "Mô tả ngắn cần ít nhất 2 ký tự")
    .max(320, "Mô tả ngắn tối đa 320 ký tự"),
  description: z
    .string()
    .trim()
    .min(2, "Mô tả chi tiết cần ít nhất 2 ký tự")
    .max(10000, "Mô tả chi tiết tối đa 10.000 ký tự"),
  marketplace: z.enum([
    "FIVEM",
    "MINECRAFT",
    "ROBLOX",
    "DISCORD_STORE",
    "SERVICES",
    "DIGITAL",
  ]),
  categoryId: z.string().trim().optional().default(""),
  priceCents: z
    .number({ message: "Giá bán phải là số hợp lệ" })
    .int("Giá bán phải là số nguyên")
    .min(0, "Giá bán không được âm")
    .max(2_000_000_000, "Giá bán vượt quá giới hạn cho phép (tối đa 500 tỷ VNĐ / $20.000.000)"),
  compareAtCents: z
    .number()
    .int()
    .min(0)
    .max(2_000_000_000, "Giá gốc vượt quá giới hạn cho phép")
    .nullable()
    .optional(),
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
  fileKey: z.string().trim().max(1000).nullable().optional(),
  fileSizeLabel: z.string().trim().max(40).nullable().optional(),
  estimatedDelivery: z.string().trim().max(120).nullable().optional(),
  discordPurchaseUrl: z.string().trim().max(300).nullable().optional(),
  discordTicketUrl: z.string().trim().max(300).nullable().optional(),
  purchaseInstructions: z.string().trim().max(1000).nullable().optional(),
  publishToDiscord: z.boolean().optional().default(true),
  discordRoomKey: z.string().trim().max(40).optional().default("auto"),
});

export const adminDiscountSchema = z.object({
  code: z.string().trim().min(3).max(32).transform((v) => v.toUpperCase()),
  description: z.string().trim().max(200).optional().or(z.literal("")),
  type: z.enum(["PERCENTAGE", "FIXED_CENTS"]),
  value: z.number().int().min(1).max(2_000_000_000),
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
