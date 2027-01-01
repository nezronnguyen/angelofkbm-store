import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonInteraction,
  ButtonStyle,
  Client,
  ContainerBuilder,
  GuildMember,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageCreateOptions,
  MessageFlags,
  ModalBuilder,
  ModalSubmitInteraction,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  StringSelectMenuInteraction,
  TextChannel,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
  ThumbnailBuilder,
} from 'discord.js';
import { Order, PrismaClient, Product, ProductCategory } from '@prisma/client';
import { CUSTOM_IDS, DEFAULT_PRODUCT_CATEGORIES, ORDER_STATUS } from '../../config/constants';
import { env } from '../../config/env';
import { ensureUser, nextSequence } from '../../database/prisma';
import { ensureProductCategories, getOrCreateSettings } from '../../services/settingsService';
import { createBrandEmbed } from '../../utils/brand';
import { formatVND, isValidHttpUrl, truncate } from '../../utils/format';
import { isStaffMember } from '../../utils/permissions';
import { formatDateCompactVN } from '../../utils/time';
import { dispatchSystemLog } from '../logging/loggingService';
import { formatStockLabel } from '../products/productService';
import {
  formatProductPrice,
  getStorefrontMeta,
  getStorefrontRoomMap,
  listUnifiedStorefrontItems,
  resolveStorefrontItemByToken,
} from '../products/storefrontService';
import { websiteCatalogAdapter } from '../products/websiteCatalogAdapter';
import { buildVietQRImageUrl, generateVietQRPngBuffer } from '../payment/vietqr';
import { getOrderCheckoutPageUrl, isSePayPgConfigured } from '../payment/sepayPgService';
import { verifyOrderViaSePayApi } from '../payment/paymentService';
import { buildStudioCard, asMessagePayload, asReplyPayload, asEditReplyPayload } from '../../utils/componentsV2';
import { BotContext } from '../../types/discord';

/**
 * Creates a new PENDING purchase order with atomic sequential Order ID (AOBKM-YYYYMMDD-0001)
 * and unique transfer content (ANGEL AOBKMYYYYMMDD0001).
 */
export async function createPurchaseOrder(
  prisma: PrismaClient,
  input: {
    guildId: string;
    ticketId?: number | null;
    channelId: string;
    user: { id: string; username: string; displayName?: string | null; avatarUrl?: string | null };
    productId: number;
    quantity?: number;
    staffId?: string | null;
  },
): Promise<{ order: Order; product: Product & { category: ProductCategory } }> {
  const quantity = Math.max(1, input.quantity ?? 1);

  return prisma.$transaction(async (tx) => {
    await ensureUser(tx, input.user);

    const product = await tx.product.findUnique({
      where: { id: input.productId },
      include: { category: true },
    });
    if (!product) throw new Error('Sản phẩm không tồn tại.');
    if (!product.isAvailable) throw new Error(`Sản phẩm **${product.name}** hiện đang tạm ngưng bán.`);
    if (product.stockQuantity >= 0 && product.stockQuantity < quantity) {
      throw new Error(`Sản phẩm **${product.name}** hiện đã hết hàng hoặc không đủ tồn kho.`);
    }
    if (product.price < 1000) {
      throw new Error(`Sản phẩm **${product.name}** có giá **Liên hệ Discord**. Vui lòng chờ Staff báo giá và tạo đơn trực tiếp!`);
    }

    const dateCompact = formatDateCompactVN(new Date());
    const seq = await nextSequence(tx, `ORDER:${dateCompact}`);
    const seqStr = String(seq).padStart(4, '0');
    const orderCode = `AOBKM-${dateCompact}-${seqStr}`;
    const transferContent = `ANGEL AOBKM${dateCompact}${seqStr}`;
    const amount = product.price * quantity;

    const order = await tx.order.create({
      data: {
        orderCode,
        transferContent,
        guildId: input.guildId,
        ticketId: input.ticketId ?? null,
        channelId: input.channelId,
        userId: input.user.id,
        productId: product.id,
        productNameSnapshot: product.name,
        unitPrice: product.price,
        quantity,
        amount,
        status: ORDER_STATUS.PENDING,
        paymentMethod: 'Bank Transfer',
        staffId: input.staffId ?? null,
      },
    });

    return { order, product };
  });
}

/**
 * Creates a custom Staff-priced PENDING order (for products selected from the external website
 * or Store catalog channel where Staff sets the exact VND price).
 * Fully integrates with SePay auto-verification, automatic invoices, leaderboard, and feedback.
 */
export async function createCustomPricedOrder(
  prisma: PrismaClient,
  input: {
    guildId: string;
    ticketId?: number | null;
    channelId: string;
    customer: { id: string; username: string; displayName?: string | null; avatarUrl?: string | null };
    productName: string;
    price: number;
    staffId: string;
    notes?: string | null;
  },
): Promise<Order> {
  if (!Number.isInteger(input.price) || input.price < 1000) {
    throw new Error('Giá tiền phải là số nguyên từ 1.000 VNĐ trở lên.');
  }
  const cleanName = input.productName.trim();
  if (!cleanName) throw new Error('Tên sản phẩm không được để trống.');

  await ensureProductCategories(prisma);

  return prisma.$transaction(async (tx) => {
    await ensureUser(tx, input.customer);

    let customCategory = await tx.productCategory.findUnique({ where: { slug: 'custom-services' } });
    if (!customCategory) {
      customCategory = await tx.productCategory.create({
        data: { slug: 'custom-services', name: 'Custom Services', sortOrder: 99, enabled: false },
      });
    }

    const systemCustomProduct = await tx.product.upsert({
      where: { productCode: 'CUSTOM-ORDER' },
      update: {},
      create: {
        productCode: 'CUSTOM-ORDER',
        name: 'Custom Store Order',
        description: 'System product record for Staff-priced / Website orders',
        price: 0,
        categoryId: customCategory.id,
        licenseType: 'Lifetime',
        stockQuantity: -1,
        isAvailable: false,
        deliveryMethod: 'Manual Staff Delivery',
      },
    });

    const dateCompact = formatDateCompactVN(new Date());
    const seq = await nextSequence(tx, `ORDER:${dateCompact}`);
    const seqStr = String(seq).padStart(4, '0');
    const orderCode = `AOBKM-${dateCompact}-${seqStr}`;
    const transferContent = `ANGEL AOBKM${dateCompact}${seqStr}`;

    return tx.order.create({
      data: {
        orderCode,
        transferContent,
        guildId: input.guildId,
        ticketId: input.ticketId ?? null,
        channelId: input.channelId,
        userId: input.customer.id,
        productId: systemCustomProduct.id,
        productNameSnapshot: cleanName.slice(0, 180),
        unitPrice: input.price,
        quantity: 1,
        amount: input.price,
        status: ORDER_STATUS.PENDING,
        paymentMethod: 'Bank Transfer',
        staffId: input.staffId,
        notes: input.notes?.trim() || null,
      },
    });
  });
}

async function fetchStoreImageAttachment(
  url: string,
  baseName: string,
): Promise<{ attachment: AttachmentBuilder; refUrl: string } | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || 'image/png';
    const ext = contentType.includes('gif')
      ? 'gif'
      : contentType.includes('webp')
        ? 'webp'
        : contentType.includes('jpeg') || contentType.includes('jpg')
          ? 'jpg'
          : 'png';
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0 || buf.length > 8 * 1024 * 1024) return null;
    const filename = `${baseName}.${ext}`;
    return {
      attachment: new AttachmentBuilder(buf, { name: filename }),
      refUrl: `attachment://${filename}`,
    };
  } catch {
    return null;
  }
}

/**
 * Builds the Gian Hàng product catalog selector sent inside Purchase tickets using Discord Components V2:
 * - Lists the 6 exact Gian Hàng AngelOfBKM Studio categories & clickable room links
 * - Reads live product posts from each configured Discord Room (Forum/Text) + DB + Website API
 * - Staff Set-Price button stays strictly hidden from public customer cards!
 */
export async function buildPurchaseSelectorMessage(
  prisma: PrismaClient,
  guildId: string,
  selectedCategorySlug?: string,
  client?: Client | null,
): Promise<MessageCreateOptions> {
  const settings = await getOrCreateSettings(prisma, guildId);
  await ensureProductCategories(prisma);

  const roomMap = await getStorefrontRoomMap(prisma, guildId);
  const items = await listUnifiedStorefrontItems(prisma, client || null, guildId, selectedCategorySlug);
  const activeCatMeta = selectedCategorySlug ? getStorefrontMeta(selectedCategorySlug) : null;

  const rawLogoUrl = isValidHttpUrl(settings.storeLogoUrl) ? settings.storeLogoUrl! : null;
  const rawBannerUrl = isValidHttpUrl(settings.storeBannerUrl)
    ? settings.storeBannerUrl!
    : isValidHttpUrl(settings.ticketBannerUrl)
      ? settings.ticketBannerUrl!
      : null;

  const files: AttachmentBuilder[] = [];
  let logoRefUrl: string | null = rawLogoUrl;
  let bannerRefUrl: string | null = rawBannerUrl;

  if (rawLogoUrl) {
    const uploaded = await fetchStoreImageAttachment(rawLogoUrl, 'store-logo');
    if (uploaded) {
      files.push(uploaded.attachment);
      logoRefUrl = uploaded.refUrl;
    }
  }
  if (rawBannerUrl) {
    const uploaded = await fetchStoreImageAttachment(rawBannerUrl, 'store-banner');
    if (uploaded) {
      files.push(uploaded.attachment);
      bannerRefUrl = uploaded.refUrl;
    }
  }

  const container = new ContainerBuilder();

  // 1. Header Section (exact same Studio Card look as Ticket Panel)
  const headerSubtitle = activeCatMeta
    ? `> ${activeCatMeta.emoji} \`${activeCatMeta.name}\` • **${items.length} sản phẩm hiện có**`
    : `> 🛒 \`-\` **Chọn mặt hàng Gian Hàng bên dưới hoặc gửi tên/link sản phẩm**`;

  const headerText = new TextDisplayBuilder().setContent(
    `## 🛍️ GIAN HÀNG ${settings.storeName.toUpperCase()} – CHỌN MẶT HÀNG\n${headerSubtitle}`,
  );

  if (logoRefUrl) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(headerText)
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(logoRefUrl).setDescription(`${settings.storeName} Logo`)),
    );
  } else {
    container.addTextDisplayComponents(headerText);
  }

  // 2. Thin Divider
  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
  );

  // 3. Gian Hàng Storefront Directory + Room Links + Live Sync Status
  const websiteUrl = websiteCatalogAdapter.getWebsiteUrl();
  const catalogChannelId = (process.env.STORE_CATALOG_CHANNEL_ID || env.STORE_CATALOG_CHANNEL_ID || '').trim();

  const roomListLines = DEFAULT_PRODUCT_CATEGORIES.map((cat) => {
    const rid = roomMap[cat.slug];
    const marker = selectedCategorySlug === cat.slug ? '👉 ' : '• ';
    return rid
      ? `${marker}${cat.emoji} **${cat.name}** — <#${rid}>`
      : `${marker}${cat.emoji} **${cat.name}** — *${cat.description}*`;
  });

  const infoLines = [
    ...roomListLines,
    '',
    'Chọn **mặt hàng** bên dưới để xem danh sách sản phẩm tự động cập nhật từ **Gian Hàng / Website**, hoặc gửi trực tiếp tên/link sản phẩm để **Staff** báo giá & tạo mã QR.',
    '```ansi',
    items.length > 0
      ? `\u001b[1;34m[+] CATALOG:\u001b[0m \u001b[1;37m${items.length} sản phẩm khả dụng${activeCatMeta ? ` (${activeCatMeta.name})` : ''}\u001b[0m   \u001b[1;32m[+] SYNC:\u001b[0m \u001b[1;37mLIVE\u001b[0m`
      : '\u001b[1;34m[+] PRICING:\u001b[0m \u001b[1;37mStaff báo giá trực tiếp • Auto VietQR & Hóa đơn 24/24\u001b[0m',
    '```',
  ];

  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(infoLines.join('\n')));

  // 4. Full-width Rounded Store Banner Gallery
  if (bannerRefUrl) {
    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    );
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL(bannerRefUrl).setDescription(`${settings.storeName} Banner`),
      ),
    );
  }

  // 5. Public Customer Links ONLY (Website / Active Storefront Room — Staff Set-Price button is hidden from customers!)
  const publicButtons = new ActionRowBuilder<ButtonBuilder>();

  if (websiteUrl) {
    publicButtons.addComponents(
      new ButtonBuilder()
        .setLabel('🌐 Website Sản Phẩm')
        .setStyle(ButtonStyle.Link)
        .setURL(websiteUrl),
    );
  }

  const activeRoomId = selectedCategorySlug ? roomMap[selectedCategorySlug] : null;
  if (activeRoomId && activeCatMeta) {
    publicButtons.addComponents(
      new ButtonBuilder()
        .setLabel(`${activeCatMeta.emoji} Mở phòng ${activeCatMeta.name}`)
        .setStyle(ButtonStyle.Link)
        .setURL(`https://discord.com/channels/${guildId}/${activeRoomId}`),
    );
  } else if (catalogChannelId) {
    publicButtons.addComponents(
      new ButtonBuilder()
        .setLabel('📁 Danh Mục Sản Phẩm')
        .setStyle(ButtonStyle.Link)
        .setURL(`https://discord.com/channels/${guildId}/${catalogChannelId}`),
    );
  }

  if (publicButtons.components.length > 0) {
    container.addActionRowComponents(publicButtons);
  }

  // 6. ALWAYS show the 6 Gian Hàng Storefront Category selector so customers can browse every room!
  const catMenu = new StringSelectMenuBuilder()
    .setCustomId(CUSTOM_IDS.ORDER_CATEGORY_SELECT)
    .setPlaceholder('📁 Chọn mặt hàng trong Gian Hàng AngelOfBKM Studio...')
    .addOptions([
      {
        label: 'Tất cả mặt hàng | All Storefront',
        value: '__ALL__',
        emoji: '🛒',
        description: 'Hiển thị sản phẩm mới nhất từ toàn bộ Gian Hàng',
        default: !selectedCategorySlug,
      },
      ...DEFAULT_PRODUCT_CATEGORIES.map((c) => ({
        label: c.name,
        value: c.slug,
        emoji: c.emoji,
        description: truncate(
          roomMap[c.slug] ? `Đã kết nối phòng • ${c.description}` : c.description,
          100,
        ),
        default: selectedCategorySlug === c.slug,
      })),
    ]);
  container.addActionRowComponents(
    new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(catMenu),
  );

  // 7. Show unified live Product Select Menu whenever items exist in Discord Room / DB / Website
  if (items.length > 0) {
    const prodMenu = new StringSelectMenuBuilder()
      .setCustomId(CUSTOM_IDS.ORDER_PRODUCT_SELECT)
      .setPlaceholder(
        activeCatMeta
          ? `🛍️ Chọn sản phẩm trong ${activeCatMeta.name} (${items.length})...`
          : `🛍️ Chọn sản phẩm từ Gian Hàng / Website (${items.length})...`,
      )
      .addOptions(
        items.slice(0, 25).map((item) => {
          const priceLabel = formatProductPrice(item.price, 'đ');
          const sourceBadge =
            item.source === 'ROOM'
              ? 'Bài đăng Gian Hàng'
              : item.source === 'WEBSITE'
                ? 'Website'
                : `${item.licenseType || 'Lifetime'}`;
          return {
            label: truncate(`${item.name} — ${priceLabel}`, 100),
            value: item.selectValue,
            description: truncate(`${item.categoryName} • ${sourceBadge}`, 100),
            emoji: getStorefrontMeta(item.categorySlug)?.emoji || '🛍️',
          };
        }),
      );
    container.addActionRowComponents(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(prodMenu),
    );
  }

  return {
    flags: MessageFlags.IsComponentsV2,
    components: [container],
    ...(files.length > 0 ? { files } : {}),
  };
}

export function buildOrderActionRow(orderCode: string): ActionRowBuilder<ButtonBuilder> {
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${CUSTOM_IDS.ORDER_SHOW_QR}:${orderCode}`)
      .setLabel('📱 Hiển thị lại mã QR')
      .setStyle(ButtonStyle.Primary),
  );

  if (isSePayPgConfigured()) {
    const checkoutLink = getOrderCheckoutPageUrl(orderCode);
    if (isValidHttpUrl(checkoutLink)) {
      row.addComponents(
        new ButtonBuilder()
          .setLabel('💳 Thanh toán qua SePay')
          .setStyle(ButtonStyle.Link)
          .setURL(checkoutLink),
      );
    }
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`${CUSTOM_IDS.ORDER_VERIFY_SEPAY}:${orderCode}`)
        .setLabel('🔄 Kiểm tra thanh toán')
        .setStyle(ButtonStyle.Success),
    );
  }

  return row;
}

/**
 * Builds the QR payment message using Discord Components V2 (Studio Card + VietQR PNG).
 */
export async function buildOrderQRMessage(
  prisma: PrismaClient,
  order: Order,
): Promise<MessageCreateOptions> {
  const settings = await getOrCreateSettings(prisma, order.guildId);

  if (!settings.bankAccountNumber || !settings.bankBin) {
    const card = await buildStudioCard({
      settings,
      title: '⚠️ CHƯA CẤU HÌNH TÀI KHOẢN NGÂN HÀNG',
      description:
        'Hệ thống chưa cấu hình Số tài khoản hoặc Bank BIN. Quản trị viên vui lòng dùng lệnh `/config payment` để thiết lập thông tin thanh toán.',
    });
    return asMessagePayload(card);
  }

  const qrParams = {
    bankBin: settings.bankBin,
    accountNumber: settings.bankAccountNumber,
    accountHolder: settings.bankAccountHolder || settings.storeName.toUpperCase(),
    amount: order.amount,
    transferContent: order.transferContent,
  };

  let imageBuffer: { buffer: Buffer; filename: string; description?: string } | undefined;
  let customImageUrl: string | null = null;

  if (settings.qrMode === 'VIETQR_URL') {
    customImageUrl = buildVietQRImageUrl(qrParams, 'compact2');
  } else {
    const { buffer } = await generateVietQRPngBuffer(qrParams);
    imageBuffer = {
      buffer,
      filename: `vietqr-${order.orderCode}.png`,
      description: `VietQR ${order.orderCode}`,
    };
  }

  const card = await buildStudioCard({
    settings,
    title: `💳 THANH TOÁN QR TỰ ĐỘNG – ${order.orderCode}`,
    subtitle: `> 🏦 \`${settings.bankName}\` • **${formatVND(order.amount, 'VNĐ')}**`,
    description: [
      `Quét mã **VietQR** bên dưới bằng ứng dụng ngân hàng để thanh toán tự động cho đơn hàng **${order.productNameSnapshot}**.`,
      '',
      '⚠️ **LƯU Ý QUAN TRỌNG:**',
      '• Chuyển **CHÍNH XÁC** số tiền và **ĐÚNG NỘI DUNG CHUYỂN KHOẢN** bên dưới.',
      '• Hệ thống tự động xác nhận qua SePay trong 5–30 giây và xuất hóa đơn.',
    ].join('\n'),
    fields: [
      { label: '🏦 **Ngân hàng**', value: `**${settings.bankName}** (\`${settings.bankBin}\`)` },
      { label: '🔢 **Số tài khoản**', value: `\`${settings.bankAccountNumber}\`` },
      { label: '👤 **Chủ tài khoản**', value: `\`${qrParams.accountHolder}\`` },
      { label: '💰 **Số tiền chính xác**', value: `**${formatVND(order.amount, 'VNĐ')}**` },
      { label: '📝 **Nội dung chuyển khoản**', value: `\`${order.transferContent}\`` },
      { label: '🧾 **Mã đơn hàng**', value: `\`${order.orderCode}\`` },
    ],
    ansiLines: [
      `\u001b[1;34m[+] AMOUNT:\u001b[0m \u001b[1;37m${formatVND(order.amount, 'VNĐ')}\u001b[0m   \u001b[1;33m[+] MEMO:\u001b[0m \u001b[1;37m${order.transferContent}\u001b[0m`,
    ],
    imageBuffer,
    customImageUrl,
    actionRows: isSePayPgConfigured() ? [buildOrderActionRow(order.orderCode)] : undefined,
    footer: `${settings.storeName} • ${settings.paymentProvider} Auto Verification`,
  });

  return asMessagePayload(card);
}

/**
 * Parses Vietnamese shorthand VND inputs such as "500000", "500.000", "500,000", "500k", "1.5m", "1m5".
 */
export function parseQuickVndAmount(raw?: string): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, '');
  if (!cleaned) return null;

  // e.g. 1m5 -> 1_500_000
  const mCompact = cleaned.match(/^(\d+)m(\d+)$/);
  if (mCompact) {
    const millions = Number(mCompact[1]);
    const frac = Number(mCompact[2]) / Math.pow(10, mCompact[2].length);
    const val = Math.round((millions + frac) * 1_000_000);
    return val > 0 ? val : null;
  }

  // e.g. 1.5m or 2m
  const mMatch = cleaned.match(/^(\d+(?:[.,]\d+)?)m$/);
  if (mMatch) {
    const val = Math.round(Number(mMatch[1].replace(',', '.')) * 1_000_000);
    return val > 0 ? val : null;
  }

  // e.g. 500k or 250.5k
  const kMatch = cleaned.match(/^(\d+(?:[.,]\d+)?)k$/);
  if (kMatch) {
    const val = Math.round(Number(kMatch[1].replace(',', '.')) * 1_000);
    return val > 0 ? val : null;
  }

  // Plain integer with optional dot/comma thousand separators (500.000 or 500,000 or 500000)
  if (/^\d{1,3}([.,]\d{3})+$/.test(cleaned) || /^\d+$/.test(cleaned)) {
    const digits = cleaned.replace(/[.,]/g, '');
    const val = Number(digits);
    return Number.isSafeInteger(val) && val > 0 ? val : null;
  }

  return null;
}

/**
 * Generates an instant Store VietQR payment card in ANY channel using Discord Components V2.
 */
export async function buildQuickQRMessage(
  prisma: PrismaClient,
  guildId: string,
  options: { amount?: number; transferContent?: string } = {},
): Promise<MessageCreateOptions> {
  const settings = await getOrCreateSettings(prisma, guildId);

  const bankName = settings.bankName || 'ACB';
  const bankBin = settings.bankBin || '970416';
  const accountNumber = settings.bankAccountNumber || '';
  const accountHolder = settings.bankAccountHolder || settings.storeName.toUpperCase();

  if (!accountNumber || !bankBin) {
    const warnCard = await buildStudioCard({
      settings,
      title: '⚠️ CHƯA CẤU HÌNH SỐ TÀI KHOẢN NGÂN HÀNG',
      description:
        'Vui lòng điền `BANK_ACCOUNT_NUMBER` trong `.env` hoặc chạy `/config payment` để thiết lập số tài khoản nhận tiền.',
    });
    return asMessagePayload(warnCard);
  }

  const amount = options.amount && options.amount > 0 ? Math.round(options.amount) : 0;
  const transferContent = (options.transferContent || `${settings.storeName.replace(/\s+/g, ' ').toUpperCase()} THANH TOAN`).trim();

  const qrParams = {
    bankBin,
    accountNumber,
    accountHolder,
    amount,
    transferContent,
  };

  let imageBuffer: { buffer: Buffer; filename: string; description?: string } | undefined;
  let customImageUrl: string | null = null;

  if (settings.qrMode === 'VIETQR_URL') {
    customImageUrl = buildVietQRImageUrl(qrParams, 'compact2');
  } else {
    const { buffer } = await generateVietQRPngBuffer(qrParams);
    imageBuffer = {
      buffer,
      filename: `vietqr-${Date.now()}.png`,
      description: `VietQR ${bankName} ${accountNumber}`,
    };
  }

  const card = await buildStudioCard({
    settings,
    title:
      amount > 0
        ? `💳 THANH TOÁN QR – ${formatVND(amount, 'VNĐ')}`
        : `💳 THÔNG TIN CHUYỂN KHOẢN – ${settings.storeName.toUpperCase()}`,
    subtitle: `> 🏦 \`${bankName}\` • **VietQR Payment**`,
    description: amount > 0
      ? `Quét mã **VietQR** bên dưới bằng ứng dụng ngân hàng để thanh toán đúng **${formatVND(amount, 'VNĐ')}** cho **${settings.storeName}**.`
      : `Quét mã **VietQR** bên dưới bằng ứng dụng ngân hàng để thanh toán nhanh cho **${settings.storeName}**.`,
    fields: [
      { label: '🏦 **Ngân hàng**', value: `**${bankName}** (\`${bankBin}\`)` },
      { label: '🔢 **Số tài khoản**', value: `\`${accountNumber}\`` },
      { label: '👤 **Chủ tài khoản**', value: `\`${accountHolder}\`` },
      ...(amount > 0 ? [{ label: '💰 **Số tiền**', value: `**${formatVND(amount, 'VNĐ')}**` }] : []),
      { label: '📝 **Nội dung chuyển khoản**', value: `\`${transferContent}\`` },
    ],
    ansiLines: [
      amount > 0
        ? `\u001b[1;34m[+] BANK:\u001b[0m \u001b[1;37m${bankName} (${accountNumber})\u001b[0m   \u001b[1;32m[+] AMOUNT:\u001b[0m \u001b[1;37m${formatVND(amount, 'VNĐ')}\u001b[0m`
        : `\u001b[1;34m[+] BANK:\u001b[0m \u001b[1;37m${bankName} • STK: ${accountNumber}\u001b[0m`,
    ],
    imageBuffer,
    customImageUrl,
    footer: `${settings.storeName} • VietQR Payment`,
  });

  return asMessagePayload(card);
}

export async function buildNewOrderMessage(
  settings: Awaited<ReturnType<typeof getOrCreateSettings>>,
  order: Order,
  options: { topText?: string; note?: string | null; actionRow?: ActionRowBuilder<ButtonBuilder> } = {},
): Promise<MessageCreateOptions> {
  const card = await buildStudioCard({
    settings,
    topText: options.topText,
    title: `${settings.storeName.toUpperCase()} – NEW ORDER`,
    subtitle: `> 🧾 \`${order.orderCode}\` • **WAITING FOR PAYMENT**`,
    fields: [
      { label: '👤 **Customer**', value: `<@${order.userId}>` },
      { label: '🛍️ **Product**', value: `**${order.productNameSnapshot}**` },
      { label: '💰 **Amount**', value: `**${formatVND(order.amount, 'VND')}**` },
      { label: '🧾 **Order ID**', value: `\`${order.orderCode}\`` },
      { label: '📝 **Transfer Content**', value: `\`${order.transferContent}\`` },
      ...(options.note ? [{ label: '📌 **Ghi chú / Link**', value: truncate(options.note, 800) }] : []),
    ],
    ansiLines: [
      `\u001b[1;33m[!] STATUS:\u001b[0m \u001b[1;37mWAITING FOR PAYMENT\u001b[0m   \u001b[1;34m[+] AMOUNT:\u001b[0m \u001b[1;37m${formatVND(order.amount, 'VNĐ')}\u001b[0m`,
    ],
    actionRows: options.actionRow ? [options.actionRow] : undefined,
    footer: `${settings.storeName} • Waiting for Verified Payment`,
  });

  return asMessagePayload(card);
}

export function buildNewOrderEmbed(
  settings: Awaited<ReturnType<typeof getOrCreateSettings>>,
  order: Order,
) {
  return createBrandEmbed(settings, {
    colorType: 'warning',
    title: 'ANGELOFBKM STORE – NEW ORDER',
    description: [
      `👤 **Customer:** <@${order.userId}>`,
      `🛍️ **Product:** ${order.productNameSnapshot}`,
      `💰 **Amount:** ${formatVND(order.amount, 'VND')}`,
      `🧾 **Order ID:** \`${order.orderCode}\``,
      `🟡 **Status:** WAITING FOR PAYMENT`,
      '',
      `📝 **Transfer Content:** \`${order.transferContent}\``,
      `💡 *Gõ \`.qr\` trong kênh này bất cứ lúc nào để hiển thị lại mã QR thanh toán.*`,
    ].join('\n'),
    includeThumbnail: true,
    footerText: `${settings.storeName} • Waiting for Verified Payment`,
  });
}

/**
 * Handles category & product select menus and confirmation buttons inside Purchase tickets.
 */
export async function handleOrderSelectInteraction(
  interaction: StringSelectMenuInteraction,
  ctx: BotContext,
): Promise<boolean> {
  if (!interaction.guildId) return false;

  if (interaction.customId === CUSTOM_IDS.ORDER_CATEGORY_SELECT) {
    await interaction.deferUpdate();
    const chosen = interaction.values[0];
    const slug = chosen === '__ALL__' ? undefined : chosen;
    const payload = await buildPurchaseSelectorMessage(ctx.prisma, interaction.guildId, slug, ctx.client);

    if (interaction.message.flags.has(MessageFlags.IsComponentsV2)) {
      await interaction.editReply({
        components: payload.components,
        files: payload.files,
      });
    } else {
      const ch = interaction.channel as TextChannel | null;
      if (ch && 'send' in ch) {
        await ch.send(payload);
        await interaction.message.delete().catch(() => null);
      }
    }
    return true;
  }

  if (interaction.customId === CUSTOM_IDS.ORDER_PRODUCT_SELECT) {
    const rawValue = interaction.values[0];
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);

    // Handle live Discord Room post or external Website product selection (`room:...` or `web:...`)
    if (rawValue.startsWith('room:') || rawValue.startsWith('web:')) {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const item = await resolveStorefrontItemByToken(ctx.prisma, ctx.client, interaction.guildId, rawValue);
      if (!item) {
        await interaction.editReply('❌ Không tìm thấy bài đăng sản phẩm này (có thể vừa được xóa hoặc cập nhật).');
        return true;
      }

      const isContactPrice = !item.price || item.price < 1000;
      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`${CUSTOM_IDS.ORDER_ROOM_REQUEST}:${item.selectValue}`)
          .setLabel(isContactPrice ? '💬 Chọn mua & Nhận báo giá' : '✅ Chọn mua sản phẩm này')
          .setStyle(ButtonStyle.Success),
      );
      if (item.jumpUrl && isValidHttpUrl(item.jumpUrl)) {
        row.addComponents(
          new ButtonBuilder()
            .setLabel('🔗 Xem bài đăng gốc')
            .setStyle(ButtonStyle.Link)
            .setURL(item.jumpUrl),
        );
      }
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(CUSTOM_IDS.ORDER_CANCEL_DRAFT)
          .setLabel('❌ Hủy')
          .setStyle(ButtonStyle.Secondary),
      );

      const priceText = isContactPrice
        ? '**Liên hệ Discord** *(Staff báo giá trực tiếp)*'
        : `**${formatVND(item.price!, 'VNĐ')}**`;
      const previewCard = await buildStudioCard({
        settings,
        title: `🛍️ ${item.name}`,
        subtitle: `> ${getStorefrontMeta(item.categorySlug)?.emoji || '📁'} \`${item.categoryName}\` • **${formatProductPrice(item.price)}**`,
        description: `${item.description}\n\n${isContactPrice ? 'Sản phẩm này có giá **Liên hệ Discord** — nhấn **💬 Chọn mua & Nhận báo giá** để ping Staff trao đổi yêu cầu & chốt giá trực tiếp trong ticket.' : 'Nhấn **✅ Chọn mua sản phẩm này** để gửi yêu cầu vào ticket cho Staff chốt đơn & xuất mã QR thanh toán.'}`,
        fields: [
          { label: '📁 **Mặt hàng**', value: item.categoryName },
          { label: '💰 **Giá bán**', value: priceText },
        ],
        customImageUrl: item.imageUrl,
        actionRows: [row],
      });

      await interaction.editReply(asEditReplyPayload(previewCard));
      return true;
    }

    // Handle Database product (`db:<id>` or legacy numeric `<id>`)
    const productId = Number(rawValue.startsWith('db:') ? rawValue.slice(3) : rawValue);
    const product = await ctx.prisma.product.findUnique({
      where: { id: productId },
      include: { category: true },
    });

    if (!product || !product.isAvailable) {
      await interaction.reply({
        content: '❌ Sản phẩm này hiện không còn khả dụng.',
        flags: MessageFlags.Ephemeral,
      });
      return true;
    }

    if (product.stockQuantity === 0) {
      await interaction.reply({
        content: `❌ Sản phẩm **${product.name}** hiện đã hết hàng.`,
        flags: MessageFlags.Ephemeral,
      });
      return true;
    }

    // If DB product has contact pricing (price = 0 -> "Liên hệ Discord"), route to Staff Quote Request instead of 0đ QR!
    const isContactPrice = product.price < 1000;
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(isContactPrice ? `${CUSTOM_IDS.ORDER_ROOM_REQUEST}:db:${product.id}` : `${CUSTOM_IDS.ORDER_CONFIRM}:${product.id}`)
        .setLabel(isContactPrice ? '💬 Chọn mua & Nhận báo giá' : '✅ Xác nhận mua hàng | Confirm Purchase')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(CUSTOM_IDS.ORDER_CANCEL_DRAFT)
        .setLabel('❌ Hủy | Cancel')
        .setStyle(ButtonStyle.Secondary),
    );

    const confirmCard = await buildStudioCard({
      settings,
      title: isContactPrice ? `💬 YÊU CẦU BÁO GIÁ – ${product.name}` : `🛒 XÁC NHẬN ĐẶT HÀNG – ${product.name}`,
      subtitle: `> 🆔 \`${product.productCode}\` • **${formatProductPrice(product.price)}**`,
      description: isContactPrice
        ? `${product.description}\n\nSản phẩm này để giá **Liên hệ Discord**. Nhấn **💬 Chọn mua & Nhận báo giá** để ping Staff vào tư vấn, chốt giá & gửi mã QR thanh toán!`
        : `${product.description}\n\nVui lòng kiểm tra kỹ thông tin và nhấn **Xác nhận mua hàng** để tạo mã đơn và mã QR thanh toán.`,
      fields: [
        { label: '📁 **Mặt hàng**', value: product.category.name },
        { label: '🔑 **License**', value: product.licenseType },
        {
          label: '💰 **Giá bán**',
          value: isContactPrice ? '**Liên hệ Discord** *(Staff báo giá trực tiếp)*' : `**${formatVND(product.price, 'VNĐ')}**`,
        },
        { label: '📦 **Tồn kho**', value: formatStockLabel(product.stockQuantity) },
        { label: '🚚 **Bàn giao**', value: product.deliveryMethod },
      ],
      customImageUrl: product.imageUrl,
      actionRows: [row],
    });

    await interaction.reply(asReplyPayload(confirmCard, true));
    return true;
  }

  return false;
}

export async function handleOrderButtonInteraction(
  interaction: ButtonInteraction,
  ctx: BotContext,
): Promise<boolean> {
  if (!interaction.guildId) return false;

  if (
    interaction.customId === CUSTOM_IDS.ORDER_STAFF_CREATE_BTN ||
    interaction.customId.startsWith(`${CUSTOM_IDS.ORDER_STAFF_CREATE_BTN}:`)
  ) {
    const explicitTicketId = interaction.customId.startsWith(`${CUSTOM_IDS.ORDER_STAFF_CREATE_BTN}:`)
      ? Number(interaction.customId.slice(CUSTOM_IDS.ORDER_STAFF_CREATE_BTN.length + 1))
      : null;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const ticket = explicitTicketId
      ? await ctx.prisma.ticket.findUnique({ where: { id: explicitTicketId } })
      : await ctx.prisma.ticket.findUnique({ where: { channelId: interaction.channelId } });
    const catConfig = ticket
      ? await ctx.prisma.ticketCategoryConfig.findUnique({
          where: { guildId_key: { guildId: interaction.guildId, key: ticket.categoryKey } },
        })
      : null;

    const member =
      (interaction.member as GuildMember | null) ||
      (interaction.guild ? await interaction.guild.members.fetch(interaction.user.id).catch(() => null) : null);

    if (!isStaffMember(member, settings, catConfig?.staffRoleId)) {
      await interaction.reply({
        content: '❌ Chỉ role được setup (Staff / Admin) mới có quyền tạo đơn và đặt giá.',
        flags: MessageFlags.Ephemeral,
      });
      return true;
    }

    const modalCustomId = ticket
      ? `${CUSTOM_IDS.ORDER_STAFF_CREATE_MODAL}:${ticket.id}`
      : CUSTOM_IDS.ORDER_STAFF_CREATE_MODAL;

    const modal = new ModalBuilder()
      .setCustomId(modalCustomId)
      .setTitle(truncate(ticket ? `💵 Tạo Đơn – ${ticket.ticketCode}` : '💵 Tạo Đơn & Đặt Giá (Staff)', 45));

    const prodInput = new TextInputBuilder()
      .setCustomId('staff_order_product')
      .setLabel('Tên sản phẩm / Dịch vụ')
      .setStyle(TextInputStyle.Short)
      .setPlaceholder('VD: FiveM Garage Script / Gói Setup Server...')
      .setRequired(true)
      .setMaxLength(160);

    const priceInput = new TextInputBuilder()
      .setCustomId('staff_order_price')
      .setLabel('Giá tiền (VNĐ — VD: 500k, 1m5, 500000)')
      .setStyle(TextInputStyle.Short)
      .setPlaceholder('500k')
      .setRequired(true)
      .setMaxLength(30);

    const noteInput = new TextInputBuilder()
      .setCustomId('staff_order_note')
      .setLabel('Ghi chú / Link sản phẩm (tùy chọn)')
      .setStyle(TextInputStyle.Paragraph)
      .setPlaceholder('VD: License Lifetime • https://...')
      .setRequired(false)
      .setMaxLength(500);

    modal.addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(prodInput),
      new ActionRowBuilder<TextInputBuilder>().addComponents(priceInput),
      new ActionRowBuilder<TextInputBuilder>().addComponents(noteInput),
    );

    await interaction.showModal(modal);
    return true;
  }

  if (interaction.customId === CUSTOM_IDS.ORDER_CANCEL_DRAFT) {
    await interaction.update({
      content: '❌ Đã hủy chọn sản phẩm. Bạn có thể chọn lại sản phẩm khác bất cứ lúc nào.',
      embeds: [],
      components: [],
    });
    return true;
  }

  if (interaction.customId === CUSTOM_IDS.ORDER_NEW_SELECT) {
    const payload = await buildPurchaseSelectorMessage(ctx.prisma, interaction.guildId, undefined, ctx.client);
    await interaction.reply({
      components: payload.components,
      files: payload.files,
      flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
    });
    return true;
  }

  // Handle customer requesting a product chosen from a Storefront Discord Room or Website
  if (interaction.customId.startsWith(`${CUSTOM_IDS.ORDER_ROOM_REQUEST}:`)) {
    const token = interaction.customId.slice(CUSTOM_IDS.ORDER_ROOM_REQUEST.length + 1);
    await interaction.deferUpdate();

    const item = await resolveStorefrontItemByToken(ctx.prisma, ctx.client, interaction.guildId, token);
    if (!item) {
      await interaction.editReply({ content: '❌ Không tìm thấy sản phẩm đã chọn.', components: [] });
      return true;
    }

    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const ticket = await ctx.prisma.ticket.findUnique({ where: { channelId: interaction.channelId } });
    const catConfig = ticket
      ? await ctx.prisma.ticketCategoryConfig.findUnique({
          where: { guildId_key: { guildId: interaction.guildId, key: ticket.categoryKey } },
        })
      : null;

    const linkRow =
      item.jumpUrl && isValidHttpUrl(item.jumpUrl)
        ? [
            new ActionRowBuilder<ButtonBuilder>().addComponents(
              new ButtonBuilder()
                .setLabel('🔗 Xem bài đăng sản phẩm')
                .setStyle(ButtonStyle.Link)
                .setURL(item.jumpUrl),
            ),
          ]
        : undefined;

    const isContactPrice = !item.price || item.price < 1000;
    const priceText = isContactPrice
      ? '**Liên hệ Discord** *(Chờ Staff báo giá)*'
      : `**${formatVND(item.price!, 'VNĐ')}**`;
    const requestCard = await buildStudioCard({
      settings,
      accentColor: 0x7c3aed,
      topText: catConfig?.staffRoleId
        ? `🔔 <@&${catConfig.staffRoleId}> — <@${interaction.user.id}> vừa ${isContactPrice ? 'yêu cầu báo giá' : 'chọn mua'} sản phẩm!`
        : `🔔 <@${interaction.user.id}> vừa ${isContactPrice ? 'yêu cầu báo giá' : 'chọn mua'} sản phẩm!`,
      title: `${isContactPrice ? '💬 YÊU CẦU BÁO GIÁ' : '🛒 YÊU CẦU MUA HÀNG'} – ${item.name}`,
      subtitle: `> ${getStorefrontMeta(item.categorySlug)?.emoji || '📁'} \`${item.categoryName}\` • **${formatProductPrice(item.price)}**`,
      fields: [
        { label: '👤 **Khách hàng**', value: `<@${interaction.user.id}>` },
        { label: '🛍️ **Sản phẩm**', value: `**${item.name}**` },
        { label: '📁 **Mặt hàng Gian Hàng**', value: item.categoryName },
        { label: '💰 **Giá bán**', value: priceText },
      ],
      customImageUrl: item.imageUrl,
      actionRows: linkRow,
      footer: `${settings.storeName} • Staff dùng /order-create, .qr <giá> hoặc nút Claim để chốt giá & gửi QR`,
    });

    const channel = interaction.channel as TextChannel | null;
    if (channel && 'send' in channel) {
      await channel.send(asMessagePayload(requestCard));
    }

    await interaction.editReply({
      content: `✅ Đã gửi yêu cầu mua **${item.name}** vào ticket để Staff chốt giá & tạo mã QR cho bạn!`,
      components: [],
    });
    return true;
  }

  if (interaction.customId.startsWith(`${CUSTOM_IDS.ORDER_VERIFY_SEPAY}:`)) {
    const orderCode = interaction.customId.slice(CUSTOM_IDS.ORDER_VERIFY_SEPAY.length + 1);
    if (!isSePayPgConfigured()) {
      await interaction.reply({
        content: '⚠️ Cổng thanh toán SePay PG chưa được cấu hình trên hệ thống.',
        flags: MessageFlags.Ephemeral,
      });
      return true;
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
      const result = await verifyOrderViaSePayApi(ctx.prisma, ctx.client, orderCode);
      await interaction.editReply(result.ok ? result.message : `⏳ ${result.message}`);
    } catch (err) {
      await interaction.editReply(
        `❌ Không thể kết nối SePay để kiểm tra đơn hàng: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
    return true;
  }

  if (interaction.customId.startsWith(`${CUSTOM_IDS.ORDER_SHOW_QR}:`)) {
    const orderCode = interaction.customId.slice(CUSTOM_IDS.ORDER_SHOW_QR.length + 1);
    const order = await ctx.prisma.order.findUnique({ where: { orderCode } });
    if (!order) {
      await interaction.reply({ content: '❌ Không tìm thấy đơn hàng.', flags: MessageFlags.Ephemeral });
      return true;
    }
    if (order.status !== ORDER_STATUS.PENDING) {
      await interaction.reply({
        content: `ℹ️ Đơn hàng \`${order.orderCode}\` hiện ở trạng thái **${order.status}**.`,
        flags: MessageFlags.Ephemeral,
      });
      return true;
    }
    await interaction.deferReply();
    const qrPayload = await buildOrderQRMessage(ctx.prisma, order);
    await interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: qrPayload.components,
      files: qrPayload.files,
    });
    return true;
  }

  if (interaction.customId.startsWith(`${CUSTOM_IDS.ORDER_CONFIRM}:`)) {
    const productId = Number(interaction.customId.slice(CUSTOM_IDS.ORDER_CONFIRM.length + 1));
    await interaction.deferUpdate();

    const ticket = await ctx.prisma.ticket.findUnique({ where: { channelId: interaction.channelId } });
    if (!ticket || ticket.categoryKey !== 'purchase') {
      await interaction.editReply({
        content: '❌ Chức năng đặt hàng chỉ hoạt động trong Purchase Ticket hợp lệ.',
        embeds: [],
        components: [],
      });
      return true;
    }

    // Check if user already has a pending order in this ticket to prevent accidental duplicates
    const existingPending = await ctx.prisma.order.findFirst({
      where: { channelId: interaction.channelId, userId: interaction.user.id, status: ORDER_STATUS.PENDING },
    });
    if (existingPending) {
      await interaction.editReply({
        content: `⚠️ Bạn đang có đơn hàng \`${existingPending.orderCode}\` đang chờ thanh toán trong ticket này. Vui lòng hoàn tất thanh toán (gõ \`.qr\`) hoặc nhờ Staff hủy đơn cũ trước khi tạo đơn mới.`,
        embeds: [],
        components: [],
      });
      return true;
    }

    try {
      const { order } = await createPurchaseOrder(ctx.prisma, {
        guildId: interaction.guildId,
        ticketId: ticket.id,
        channelId: interaction.channelId,
        user: {
          id: interaction.user.id,
          username: interaction.user.username,
          displayName: interaction.user.displayName,
          avatarUrl: interaction.user.displayAvatarURL(),
        },
        productId,
        staffId: ticket.claimedById,
      });

      const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
      const actionRow = buildOrderActionRow(order.orderCode);
      const orderMsg = await buildNewOrderMessage(settings, order, {
        topText: `🔔 <@${order.userId}> đã tạo đơn hàng mới \`${order.orderCode}\`!`,
        actionRow,
      });
      const qrPayload = await buildOrderQRMessage(ctx.prisma, order);

      await interaction.editReply({
        content: `✅ Đã tạo đơn hàng \`${order.orderCode}\` thành công! Thông tin thanh toán đã được gửi vào kênh ticket.`,
        embeds: [],
        components: [],
      });

      const channel = interaction.channel as TextChannel | null;
      if (channel && 'send' in channel) {
        await channel.send(orderMsg);
        await channel.send(qrPayload);
      }

      await dispatchSystemLog(ctx.prisma, ctx.client, {
        guildId: interaction.guildId,
        category: 'PURCHASE_LOG',
        action: 'ORDER_CREATED',
        actorId: interaction.user.id,
        targetId: interaction.user.id,
        channelId: interaction.channelId,
        description: `Đơn hàng mới \`${order.orderCode}\` đã được tạo (**${order.productNameSnapshot}** – ${formatVND(order.amount)}).`,
        fields: [
          { name: '📝 Nội dung CK', value: `\`${order.transferContent}\``, inline: true },
          { name: '🟡 Trạng thái', value: 'WAITING FOR PAYMENT', inline: true },
        ],
      });
    } catch (err) {
      await interaction.editReply({
        content: `❌ Không thể tạo đơn hàng: ${err instanceof Error ? err.message : String(err)}`,
        embeds: [],
        components: [],
      });
    }
    return true;
  }

  return false;
}

export async function handleOrderModalSubmit(
  interaction: ModalSubmitInteraction,
  ctx: BotContext,
): Promise<boolean> {
  const isStaffModal =
    interaction.customId === CUSTOM_IDS.ORDER_STAFF_CREATE_MODAL ||
    interaction.customId.startsWith(`${CUSTOM_IDS.ORDER_STAFF_CREATE_MODAL}:`);
  if (!isStaffModal) return false;
  if (!interaction.guild || !interaction.guildId || !interaction.channelId) return true;

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const explicitTicketId = interaction.customId.startsWith(`${CUSTOM_IDS.ORDER_STAFF_CREATE_MODAL}:`)
    ? Number(interaction.customId.slice(CUSTOM_IDS.ORDER_STAFF_CREATE_MODAL.length + 1))
    : null;

  const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
  const ticket = explicitTicketId
    ? await ctx.prisma.ticket.findUnique({ where: { id: explicitTicketId } })
    : await ctx.prisma.ticket.findUnique({ where: { channelId: interaction.channelId } });
  const catConfig = ticket
    ? await ctx.prisma.ticketCategoryConfig.findUnique({
        where: { guildId_key: { guildId: interaction.guildId, key: ticket.categoryKey } },
      })
    : null;

  const member =
    (interaction.member as GuildMember | null) ||
    (await interaction.guild.members.fetch(interaction.user.id).catch(() => null));

  if (!isStaffMember(member, settings, catConfig?.staffRoleId)) {
    await interaction.editReply('❌ Chỉ role được setup (Staff / Admin) mới có quyền đặt giá và tạo đơn hàng.');
    return true;
  }

  const productName = interaction.fields.getTextInputValue('staff_order_product').trim();
  const priceRaw = interaction.fields.getTextInputValue('staff_order_price').trim();
  const note = interaction.fields.getTextInputValue('staff_order_note').trim() || null;

  const price = parseQuickVndAmount(priceRaw);
  if (!price || price < 1000) {
    await interaction.editReply(`❌ Giá tiền \`${priceRaw}\` không hợp lệ! Hãy nhập từ \`1.000 VNĐ\` trở lên (vd: \`500k\`, \`1m5\`, \`500000\`).`);
    return true;
  }

  const targetChannelId = ticket?.channelId || interaction.channelId;
  const customerId = ticket?.creatorId || interaction.user.id;
  const customerUser = await ctx.client.users.fetch(customerId).catch(() => null);

  try {
    const order = await createCustomPricedOrder(ctx.prisma, {
      guildId: interaction.guildId,
      ticketId: ticket?.id ?? null,
      channelId: targetChannelId,
      customer: {
        id: customerId,
        username: customerUser?.username || customerId,
        displayName: customerUser?.displayName || customerUser?.username || customerId,
        avatarUrl: customerUser?.displayAvatarURL() || null,
      },
      productName,
      price,
      staffId: interaction.user.id,
      notes: note,
    });

    const actionRow = buildOrderActionRow(order.orderCode);
    const orderMsg = await buildNewOrderMessage(settings, order, {
      topText: `🔔 <@${order.userId}> — Staff <@${interaction.user.id}> đã chốt đơn hàng \`${order.orderCode}\` (**${formatVND(order.amount, 'VNĐ')}**)!`,
      note,
      actionRow,
    });
    const qrPayload = await buildOrderQRMessage(ctx.prisma, order);

    const targetChannel = (await ctx.client.channels.fetch(targetChannelId).catch(() => interaction.channel)) as TextChannel | null;
    if (targetChannel && 'send' in targetChannel) {
      await targetChannel.send(orderMsg);
      await targetChannel.send(qrPayload);
    }

    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      category: 'PURCHASE_LOG',
      action: 'STAFF_ORDER_CREATED',
      actorId: interaction.user.id,
      targetId: order.userId,
      channelId: targetChannelId,
      description: `Staff <@${interaction.user.id}> đã tạo đơn báo giá \`${order.orderCode}\` (**${order.productNameSnapshot}** – ${formatVND(order.amount)}).`,
      fields: [
        { name: '📝 Nội dung CK', value: `\`${order.transferContent}\``, inline: true },
        { name: '🟡 Trạng thái', value: 'WAITING FOR PAYMENT', inline: true },
      ],
    });

    await interaction.editReply(
      `✅ Đã tạo đơn hàng \`${order.orderCode}\` (**${productName}** — **${formatVND(price, 'VNĐ')}**) và gửi mã QR thanh toán tự động vào <#${targetChannelId}>!`,
    );
  } catch (err) {
    await interaction.editReply(`❌ Không thể tạo đơn: ${err instanceof Error ? err.message : String(err)}`);
  }

  return true;
}
