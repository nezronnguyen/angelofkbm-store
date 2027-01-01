import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  ForumChannel,
  Message,
  MessageFlags,
  TextChannel,
} from 'discord.js';
import { PrismaClient } from '@prisma/client';
import { DEFAULT_PRODUCT_CATEGORIES, LICENSE_TYPES, LicenseType } from '../../config/constants';
import { env } from '../../config/env';
import { getOrCreateSettings } from '../../services/settingsService';
import { asMessagePayload, buildStudioCard } from '../../utils/componentsV2';
import { formatVND, isValidHttpUrl, truncate } from '../../utils/format';
import { logger } from '../../utils/logger';
import { createProduct, listProducts } from './productService';
import { websiteCatalogAdapter } from './websiteCatalogAdapter';

export const STOREFRONT_LOG_PREFIX = 'STOREFRONT_ROOM:';

export interface StorefrontItem {
  /** Unique token for select menu value: `db:<id>` | `room:<slug>:<msgOrThreadId>` | `web:<id>` */
  selectValue: string;
  source: 'DB' | 'ROOM' | 'WEBSITE';
  categorySlug: string;
  categoryName: string;
  name: string;
  description: string;
  price: number | null;
  imageUrl: string | null;
  jumpUrl: string | null;
  dbProductId?: number;
  productCode?: string;
  licenseType?: string;
  stockQuantity?: number;
  deliveryMethod?: string;
  createdTimestamp: number;
}

interface RoomCacheEntry {
  items: StorefrontItem[];
  expiresAt: number;
}

const roomFeedCache = new Map<string, RoomCacheEntry>();
const ROOM_CACHE_TTL_MS = 20_000; // 20s cache — fresh & super responsive

export function invalidateStorefrontRoomCache(channelId?: string | null): void {
  if (!channelId) {
    roomFeedCache.clear();
    return;
  }
  for (const key of roomFeedCache.keys()) {
    if (key.endsWith(`:${channelId}`)) {
      roomFeedCache.delete(key);
    }
  }
}

export function getStorefrontMeta(slug: string) {
  return DEFAULT_PRODUCT_CATEGORIES.find((c) => c.slug === slug) || null;
}

/**
 * Resolves the Discord Room ID for every Gian Hàng category:
 * Priority 1: Live Discord configuration via `/config storefront` (LogConfig `STOREFRONT_ROOM:<slug>`)
 * Priority 2: `.env` variables (`ROOM_LAUNCHER_ID`, `ROOM_SCRIPT_OTHER_ID`, etc.)
 */
export async function getStorefrontRoomMap(
  prisma: PrismaClient,
  guildId: string,
): Promise<Record<string, string | null>> {
  const rows = await prisma.logConfig.findMany({
    where: {
      guildId,
      category: { startsWith: STOREFRONT_LOG_PREFIX },
    },
  });

  const dbMap = new Map<string, string | null>();
  for (const r of rows) {
    const slug = r.category.slice(STOREFRONT_LOG_PREFIX.length);
    if (r.enabled && r.channelId) {
      dbMap.set(slug, r.channelId.trim());
    }
  }

  const result: Record<string, string | null> = {};
  for (const cat of DEFAULT_PRODUCT_CATEGORIES) {
    const fromDb = dbMap.get(cat.slug) || null;
    const fromEnv =
      (process.env[cat.envKey] || (env as Record<string, unknown>)[cat.envKey] || '')
        .toString()
        .trim() || null;
    result[cat.slug] = fromDb || fromEnv;
  }
  return result;
}

export async function setStorefrontRoom(
  prisma: PrismaClient,
  guildId: string,
  slug: string,
  channelId: string | null,
): Promise<void> {
  const categoryKey = `${STOREFRONT_LOG_PREFIX}${slug}`;
  await prisma.logConfig.upsert({
    where: { guildId_category: { guildId, category: categoryKey } },
    update: {
      channelId,
      enabled: Boolean(channelId),
    },
    create: {
      guildId,
      category: categoryKey,
      channelId,
      enabled: Boolean(channelId),
    },
  });
  invalidateStorefrontRoomCache(channelId);
}

export function formatProductPrice(price: number | null | undefined, suffix: 'VNĐ' | 'VND' | 'đ' = 'VNĐ'): string {
  if (typeof price !== 'number' || !Number.isFinite(price) || price < 1000) {
    return 'Liên hệ Discord';
  }
  return formatVND(price, suffix);
}

const CONTACT_PRICE_REGEX =
  /(?:liên\s*hệ|lien\s*he|contact|inbox|\bib\b|thỏa\s*thuận|thoa\s*thuan|tùy\s*chọn|tuy\s*chon|báo\s*giá|bao\s*gia|custom|\bdm\b|discord)/i;

/**
 * Parses price values coming from Website API / JSON (`500000`, `"500k"`, `"500.000đ"`, `"Liên hệ Discord"`, `0`, `null`).
 * Returns `null` whenever the price is "Liên hệ Discord" / contact-based.
 */
export function parseWebsitePriceInput(raw: number | string | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 1000) return null;
    return Math.round(raw);
  }
  const str = String(raw).trim();
  if (!str || CONTACT_PRICE_REGEX.test(str)) return null;

  const cleaned = str.toLowerCase().replace(/\s*(?:vnđ|vnd|đ)\s*$/i, '').replace(/\s+/g, '');
  const mCompact = cleaned.match(/^(\d+)m(\d+)$/);
  if (mCompact) {
    const val = Math.round((Number(mCompact[1]) + Number(mCompact[2]) / Math.pow(10, mCompact[2].length)) * 1_000_000);
    return val >= 1000 && val <= 500_000_000 ? val : null;
  }
  const mMatch = cleaned.match(/^(\d+(?:[.,]\d+)?)m$/);
  if (mMatch) {
    const val = Math.round(Number(mMatch[1].replace(',', '.')) * 1_000_000);
    return val >= 1000 && val <= 500_000_000 ? val : null;
  }
  const kMatch = cleaned.match(/^(\d+(?:[.,]\d+)?)k$/);
  if (kMatch) {
    const val = Math.round(Number(kMatch[1].replace(',', '.')) * 1_000);
    return val >= 1000 && val <= 500_000_000 ? val : null;
  }
  if (/^\d{1,3}([.,]\d{3})+$/.test(cleaned) || /^\d+$/.test(cleaned)) {
    const val = Number(cleaned.replace(/[.,]/g, ''));
    return Number.isSafeInteger(val) && val >= 1000 && val <= 500_000_000 ? val : null;
  }
  return null;
}

/**
 * Extracts VND price from Vietnamese/English product posts (e.g. "Giá: 500.000đ", "500k", "1m5", "760,000 VND").
 * Explicitly detects "Giá: Liên hệ Discord" / "Price: Contact" and returns `null` so it displays "Liên hệ Discord".
 */
export function extractPriceFromPostText(text: string): number | null {
  if (!text) return null;

  // Check if the post explicitly declares contact-based pricing (e.g. "Giá: Liên hệ Discord", "Price: Contact")
  if (
    /(?:giá|gia|price|cost)\s*[:：\-]?\s*(?:\*{0,2}\s*)?(?:liên\s*hệ|lien\s*he|contact|inbox|ib\b|thỏa\s*thuận|thoa\s*thuan|báo\s*giá|bao\s*gia|dm\b|discord)/i.test(
      text,
    )
  ) {
    return null;
  }

  const priceLineMatch = text.match(
    /(?:giá|gia|price|cost)[^0-9]{0,20}(\d+m\d+|\d+(?:[.,]\d+)?\s*[km]|\d{1,3}(?:[.,]\d{3})+)/i,
  );
  const rawToken =
    priceLineMatch?.[1] ||
    text.match(/(?:^|[^0-9])(\d+m\d+|\d+(?:[.,]\d+)?\s*[km]|\d{1,3}(?:[.,]\d{3})+)\s*(?:vnđ|vnd|đ)(?=$|[\s.,!?)])/i)?.[1];

  if (!rawToken) return null;
  const cleaned = rawToken.trim().toLowerCase().replace(/\s+/g, '');

  const mCompact = cleaned.match(/^(\d+)m(\d+)$/);
  if (mCompact) {
    const val = Math.round((Number(mCompact[1]) + Number(mCompact[2]) / Math.pow(10, mCompact[2].length)) * 1_000_000);
    return val >= 1000 && val <= 500_000_000 ? val : null;
  }
  const mMatch = cleaned.match(/^(\d+(?:[.,]\d+)?)m$/);
  if (mMatch) {
    const val = Math.round(Number(mMatch[1].replace(',', '.')) * 1_000_000);
    return val >= 1000 && val <= 500_000_000 ? val : null;
  }
  const kMatch = cleaned.match(/^(\d+(?:[.,]\d+)?)k$/);
  if (kMatch) {
    const val = Math.round(Number(kMatch[1].replace(',', '.')) * 1_000);
    return val >= 1000 && val <= 500_000_000 ? val : null;
  }
  if (/^\d{1,3}([.,]\d{3})+$/.test(cleaned)) {
    const val = Number(cleaned.replace(/[.,]/g, ''));
    return val >= 1000 && val <= 500_000_000 ? val : null;
  }
  return null;
}

function extractTextFromV2Components(components: readonly unknown[]): string[] {
  const texts: string[] = [];
  const walk = (nodes: readonly unknown[]) => {
    for (const node of nodes) {
      if (!node || typeof node !== 'object') continue;
      const obj = node as { content?: string; components?: readonly unknown[]; accessory?: unknown };
      if (typeof obj.content === 'string' && obj.content.trim()) {
        texts.push(obj.content.trim());
      }
      if (Array.isArray(obj.components)) walk(obj.components);
      if (obj.accessory && typeof obj.accessory === 'object') walk([obj.accessory]);
    }
  };
  walk(components);
  return texts;
}

function extractImageFromMessage(msg: Message | null): string | null {
  if (!msg) return null;
  for (const att of msg.attachments.values()) {
    if (att.contentType?.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test((att.name || att.url).split('?')[0])) {
      return att.url;
    }
  }
  // Also extract images inside Components V2 MediaGallery (type 12)
  const findV2GalleryImage = (nodes: readonly unknown[]): string | null => {
    for (const node of nodes) {
      if (!node || typeof node !== 'object') continue;
      const obj = node as {
        type?: number;
        items?: Array<{ media?: { url?: string } }>;
        components?: readonly unknown[];
      };
      if (obj.type === 12 && Array.isArray(obj.items)) {
        for (const it of obj.items) {
          if (it?.media?.url) return it.media.url;
        }
      }
      if (Array.isArray(obj.components)) {
        const found = findV2GalleryImage(obj.components);
        if (found) return found;
      }
    }
    return null;
  };
  if (msg.flags?.has(MessageFlags.IsComponentsV2)) {
    const v2Img = findV2GalleryImage(msg.components as readonly unknown[]);
    if (v2Img) return v2Img;
  }
  for (const embed of msg.embeds) {
    if (embed.image?.url) return embed.image.url;
    if (embed.thumbnail?.url) return embed.thumbnail.url;
  }
  return null;
}

function cleanMarkdownTitle(raw: string): string {
  return raw
    .replace(/^#+\s*/, '')
    .replace(/\*\*/g, '')
    .replace(/[`_~]/g, '')
    .replace(/^>\s*/, '')
    .trim();
}

function parseTextMessageAsStorefrontItem(
  msg: Message,
  slug: string,
  categoryName: string,
): StorefrontItem | null {
  const embed = msg.embeds[0];
  const v2Texts = msg.flags?.has(MessageFlags.IsComponentsV2)
    ? extractTextFromV2Components(msg.components as readonly unknown[])
    : [];

  const combinedText = [
    embed?.title || '',
    embed?.description || '',
    ...(embed?.fields || []).map((f) => `${f.name}: ${f.value}`),
    ...v2Texts,
    msg.content || '',
  ]
    .filter(Boolean)
    .join('\n')
    .trim();

  if (!combinedText) return null;

  const lines = combinedText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const rawTitle = embed?.title || lines[0] || '';
  const name = truncate(cleanMarkdownTitle(rawTitle), 100);
  if (!name || name.length < 2) return null;

  const descriptionLines = embed?.description
    ? [embed.description]
    : lines.slice(1).filter((l) => !l.startsWith('-# '));
  const description = truncate(descriptionLines.join('\n') || 'Xem chi tiết tại bài đăng gian hàng.', 900);
  const price = extractPriceFromPostText(combinedText);
  const imageUrl = extractImageFromMessage(msg);

  return {
    selectValue: `room:${slug}:${msg.id}`,
    source: 'ROOM',
    categorySlug: slug,
    categoryName,
    name,
    description,
    price,
    imageUrl,
    jumpUrl: msg.url,
    createdTimestamp: msg.createdTimestamp,
  };
}

/**
 * Live-reads product posts published inside a Discord Storefront Room (supports BOTH Forum Channels & Text Channels!).
 * Any post published by your Website (via Webhook/Bot/API) or Staff immediately appears in Purchase Tickets!
 */
export async function fetchProductsFromDiscordRoom(
  client: Client | null,
  guildId: string,
  slug: string,
  roomId: string,
): Promise<StorefrontItem[]> {
  if (!client || !roomId) return [];

  const cacheKey = `${guildId}:${slug}:${roomId}`;
  const cached = roomFeedCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.items;
  }

  const catMeta = getStorefrontMeta(slug);
  const categoryName = catMeta?.name || slug.toUpperCase();
  const items: StorefrontItem[] = [];

  try {
    const channel = await client.channels.fetch(roomId).catch(() => null);
    if (!channel) return [];

    // 1. Discord Forum Channel (SCRIPT-OTHER, MAPS-OTHER, UI-LAUNCHER-OTHER, MINECRAFT-MODPACK, CÀY-THUÊ)
    if (channel.type === ChannelType.GuildForum) {
      const forum = channel as ForumChannel;
      const active = await forum.threads.fetchActive().catch(() => null);
      const archived = await forum.threads.fetchArchived({ limit: 20 }).catch(() => null);

      const seen = new Set<string>();
      const allThreads = [
        ...(active ? [...active.threads.values()] : []),
        ...(archived ? [...archived.threads.values()] : []),
      ]
        .filter((t) => {
          if (seen.has(t.id)) return false;
          seen.add(t.id);
          return true;
        })
        .sort((a, b) => (b.createdTimestamp || 0) - (a.createdTimestamp || 0))
        .slice(0, 20);

      for (const thread of allThreads) {
        const starter = await thread.fetchStarterMessage().catch(() => null);
        const v2Texts =
          starter && starter.flags?.has(MessageFlags.IsComponentsV2)
            ? extractTextFromV2Components(starter.components as readonly unknown[])
            : [];
        const starterText = [
          starter?.embeds?.[0]?.description || '',
          ...(starter?.embeds?.[0]?.fields || []).map((f) => `${f.name}: ${f.value}`),
          ...v2Texts,
          starter?.content || '',
        ]
          .filter(Boolean)
          .join('\n')
          .trim();

        const price = extractPriceFromPostText(`${thread.name}\n${starterText}`);
        const imageUrl = extractImageFromMessage(starter);

        items.push({
          selectValue: `room:${slug}:${thread.id}`,
          source: 'ROOM',
          categorySlug: slug,
          categoryName,
          name: truncate(cleanMarkdownTitle(thread.name), 100),
          description: truncate(starterText || 'Nhấn xem bài đăng gốc trong gian hàng để xem ảnh/video chi tiết.', 900),
          price,
          imageUrl,
          jumpUrl: `https://discord.com/channels/${guildId}/${thread.id}`,
          createdTimestamp: thread.createdTimestamp || Date.now(),
        });
      }
    } else if (
      channel.type === ChannelType.GuildText ||
      channel.type === ChannelType.GuildAnnouncement
    ) {
      // 2. Discord Text / Announcement Channel (e.g. # 📁 | LAUNCHER)
      const textCh = channel as TextChannel;
      const msgs = await textCh.messages.fetch({ limit: 30 }).catch(() => null);
      if (msgs) {
        const sorted = [...msgs.values()].sort((a, b) => b.createdTimestamp - a.createdTimestamp);
        for (const msg of sorted) {
          const parsed = parseTextMessageAsStorefrontItem(msg, slug, categoryName);
          if (parsed) items.push(parsed);
          if (items.length >= 20) break;
        }
      }
    }
  } catch (err) {
    logger.warn('Failed reading storefront Discord room', { slug, roomId, error: String(err) });
  }

  roomFeedCache.set(cacheKey, { items, expiresAt: Date.now() + ROOM_CACHE_TTL_MS });
  return items;
}

/**
 * Fetches unified storefront products for a category (or all categories):
 * merges DB products + live Discord Room posts (Forum/Text) + external Website API items!
 */
export async function listUnifiedStorefrontItems(
  prisma: PrismaClient,
  client: Client | null,
  guildId: string,
  categorySlug?: string,
): Promise<StorefrontItem[]> {
  const result: StorefrontItem[] = [];
  const seenNames = new Set<string>();

  // 1. Live Discord Room posts (Forum threads / Text posts published by Website or Staff)
  const roomMap = await getStorefrontRoomMap(prisma, guildId);
  const slugsToRead = categorySlug
    ? [categorySlug]
    : DEFAULT_PRODUCT_CATEGORIES.map((c) => c.slug);

  const roomItemArrays = await Promise.all(
    slugsToRead.map((slug) => {
      const rid = roomMap[slug];
      return rid ? fetchProductsFromDiscordRoom(client, guildId, slug, rid) : Promise.resolve([]);
    }),
  );

  for (const arr of roomItemArrays) {
    for (const item of arr) {
      const norm = `${item.categorySlug}:${item.name.toLowerCase()}`;
      if (seenNames.has(norm)) continue;
      seenNames.add(norm);
      result.push(item);
    }
  }

  // 2. Database products (added via /product-add or POST /api/products/publish)
  const dbProducts = await listProducts(prisma, {
    categorySlug,
    onlyAvailable: true,
  });

  for (const p of dbProducts) {
    const norm = `${p.category.slug}:${p.name.toLowerCase()}`;
    if (seenNames.has(norm)) continue;
    seenNames.add(norm);
    result.push({
      selectValue: `db:${p.id}`,
      source: 'DB',
      categorySlug: p.category.slug,
      categoryName: p.category.name,
      name: p.name,
      description: p.description,
      price: p.price >= 1000 ? p.price : null,
      imageUrl: p.imageUrl,
      jumpUrl: roomMap[p.category.slug]
        ? `https://discord.com/channels/${guildId}/${roomMap[p.category.slug]}`
        : null,
      dbProductId: p.id,
      productCode: p.productCode,
      licenseType: p.licenseType,
      stockQuantity: p.stockQuantity,
      deliveryMethod: p.deliveryMethod,
      createdTimestamp: p.createdAt.getTime(),
    });
  }

  // 3. External Website Catalog API items (when STORE_WEBSITE_API_URL is configured)
  if (websiteCatalogAdapter.isConfigured()) {
    const webItems = await websiteCatalogAdapter.fetchProducts();
    for (const w of webItems) {
      const wSlug = normalizeStorefrontSlug(w.category || 'script-other');
      if (categorySlug && wSlug !== categorySlug) continue;
      const norm = `${wSlug}:${w.name.toLowerCase()}`;
      if (seenNames.has(norm)) continue;
      seenNames.add(norm);
      const meta = getStorefrontMeta(wSlug);
      result.push({
        selectValue: `web:${wSlug}:${String(w.id).slice(0, 40)}`,
        source: 'WEBSITE',
        categorySlug: wSlug,
        categoryName: meta?.name || wSlug.toUpperCase(),
        name: truncate(w.name, 100),
        description: truncate(w.description || 'Sản phẩm từ Website AngelOfBKM Studio.', 900),
        price: parseWebsitePriceInput(w.price),
        imageUrl: w.imageUrl && isValidHttpUrl(w.imageUrl) ? w.imageUrl : null,
        jumpUrl: w.url && isValidHttpUrl(w.url) ? w.url : websiteCatalogAdapter.getWebsiteUrl(),
        createdTimestamp: Date.now(),
      });
    }
  }

  return result.sort((a, b) => b.createdTimestamp - a.createdTimestamp);
}

/**
 * Resolves a single room/website storefront item by its select token (`room:<slug>:<id>` or `web:<slug>:<id>`).
 */
export async function resolveStorefrontItemByToken(
  prisma: PrismaClient,
  client: Client | null,
  guildId: string,
  token: string,
): Promise<StorefrontItem | null> {
  if (token.startsWith('db:')) {
    const id = Number(token.slice(3));
    if (!Number.isInteger(id)) return null;
    const p = await prisma.product.findUnique({ where: { id }, include: { category: true } });
    if (!p) return null;
    const roomMap = await getStorefrontRoomMap(prisma, guildId);
    return {
      selectValue: `db:${p.id}`,
      source: 'DB',
      categorySlug: p.category.slug,
      categoryName: p.category.name,
      name: p.name,
      description: p.description,
      price: p.price >= 1000 ? p.price : null,
      imageUrl: p.imageUrl,
      jumpUrl: roomMap[p.category.slug]
        ? `https://discord.com/channels/${guildId}/${roomMap[p.category.slug]}`
        : null,
      dbProductId: p.id,
      productCode: p.productCode,
      licenseType: p.licenseType,
      stockQuantity: p.stockQuantity,
      deliveryMethod: p.deliveryMethod,
      createdTimestamp: p.createdAt.getTime(),
    };
  }

  const parts = token.split(':');
  if (parts.length < 3) return null;
  const slug = parts[1];
  const all = await listUnifiedStorefrontItems(prisma, client, guildId, slug);
  return all.find((i) => i.selectValue === token) || null;
}

export function normalizeStorefrontSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const exact = DEFAULT_PRODUCT_CATEGORIES.find((c) => c.slug === cleaned);
  if (exact) return exact.slug;

  if (cleaned.includes('ui') && cleaned.includes('launcher')) return 'ui-launcher-other';
  if (cleaned.includes('launcher')) return 'launcher';
  if (cleaned.includes('script')) return 'script-other';
  if (cleaned.includes('map') || cleaned.includes('mlo')) return 'maps-other';
  if (cleaned.includes('minecraft') || cleaned.includes('modpack')) return 'minecraft-modpack';
  if (cleaned.includes('cay') || cleaned.includes('thue') || cleaned.includes('boost')) return 'cay-thue';
  if (cleaned.includes('discord') || cleaned.includes('bot')) return 'discord-bot';

  return 'script-other';
}

export interface WebsitePublishPayload {
  guildId?: string;
  category: string;
  name: string;
  price?: number | string | null;
  description?: string;
  imageUrl?: string | null;
  url?: string | null;
  licenseType?: string;
  deliveryMethod?: string;
  postToDiscord?: boolean;
}

/**
 * Called by Express endpoint `POST /api/products/publish` when your Website publishes a new product:
 * 1. Saves/updates product in DB under the matching Gian Hàng category (`price = 0` means "Liên hệ Discord").
 * 2. Automatically posts a Components V2 product card into the configured Discord Room
 *    (creates a Forum Post if Forum Channel, or sends a Message if Text Channel!).
 * 3. Immediately refreshes Purchase Ticket product dropdowns.
 */
export async function publishWebsiteProductToStorefront(
  prisma: PrismaClient,
  client: Client | null,
  payload: WebsitePublishPayload,
): Promise<{
  productCode: string;
  categorySlug: string;
  priceDisplay: string;
  discordRoomId: string | null;
  discordPostUrl: string | null;
}> {
  const guildId = (payload.guildId || env.DISCORD_GUILD_ID || '').trim();
  const categorySlug = normalizeStorefrontSlug(payload.category || 'script-other');
  const catMeta = getStorefrontMeta(categorySlug);
  const name = truncate(String(payload.name || '').trim(), 100);
  if (!name) throw new Error('Thiếu tên sản phẩm (name).');

  const parsedPrice = parseWebsitePriceInput(payload.price);
  const dbPrice = parsedPrice ?? 0; // 0 = "Liên hệ Discord" (contact pricing)
  const priceDisplay = formatProductPrice(parsedPrice);
  const description = truncate(
    String(payload.description || `Sản phẩm mới thuộc mục ${catMeta?.name || categorySlug}.`).trim(),
    1500,
  );
  const imageUrl = payload.imageUrl && isValidHttpUrl(payload.imageUrl) ? payload.imageUrl : null;
  const webUrl = payload.url && isValidHttpUrl(payload.url) ? payload.url : websiteCatalogAdapter.getWebsiteUrl();
  const licenseType = (LICENSE_TYPES as readonly string[]).includes(payload.licenseType || '')
    ? (payload.licenseType as LicenseType)
    : 'Lifetime';

  const product = await createProduct(prisma, {
    name,
    price: dbPrice,
    categorySlug,
    description,
    licenseType,
    stockQuantity: -1,
    imageUrl,
    isAvailable: true,
    deliveryMethod: payload.deliveryMethod || 'Manual Staff Delivery',
  });

  let discordRoomId: string | null = null;
  let discordPostUrl: string | null = null;

  if (client && guildId && payload.postToDiscord !== false) {
    const roomMap = await getStorefrontRoomMap(prisma, guildId);
    discordRoomId = roomMap[categorySlug] || null;

    if (discordRoomId) {
      const channel = await client.channels.fetch(discordRoomId).catch(() => null);
      if (channel) {
        const settings = await getOrCreateSettings(prisma, guildId);
        const btnRow = new ActionRowBuilder<ButtonBuilder>();
        if (webUrl) {
          btnRow.addComponents(
            new ButtonBuilder()
              .setLabel('🌐 Xem trên Website')
              .setStyle(ButtonStyle.Link)
              .setURL(webUrl),
          );
        }

        const priceText = `**${priceDisplay}**`;
        const card = await buildStudioCard({
          settings,
          accentColor: 0x7c3aed,
          title: `${catMeta?.emoji || '🛍️'} ${name}`,
          subtitle: `> 🛒 \`${catMeta?.name || categorySlug.toUpperCase()}\` • **${product.productCode}**`,
          description,
          fields: [
            { label: '💰 **Giá bán**', value: priceText },
            { label: '🔑 **License**', value: licenseType },
            { label: '🛒 **Đặt mua**', value: parsedPrice ? 'Mở Ticket **Mua hàng** để chọn ngay sản phẩm này!' : 'Mở Ticket **Mua hàng** để nhận báo giá trực tiếp từ Staff!' },
          ],
          customImageUrl: imageUrl,
          actionRows: btnRow.components.length > 0 ? [btnRow] : undefined,
          footer: `${settings.storeName} • Đồng bộ tự động từ Website`,
        });

        const msgPayload = asMessagePayload(card);

        if (channel.type === ChannelType.GuildForum) {
          const forum = channel as ForumChannel;
          const createdThread = await forum.threads.create({
            name: truncate(name, 100),
            message: msgPayload,
          });
          discordPostUrl = `https://discord.com/channels/${guildId}/${createdThread.id}`;
        } else if (
          channel.type === ChannelType.GuildText ||
          channel.type === ChannelType.GuildAnnouncement
        ) {
          const sent = await (channel as TextChannel).send(msgPayload);
          discordPostUrl = sent.url;
        }

        invalidateStorefrontRoomCache(discordRoomId);
      }
    }
  }

  return {
    productCode: product.productCode,
    categorySlug,
    priceDisplay,
    discordRoomId,
    discordPostUrl,
  };
}
