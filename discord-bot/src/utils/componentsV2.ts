import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ContainerBuilder,
  InteractionEditReplyOptions,
  InteractionReplyOptions,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageCreateOptions,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} from 'discord.js';
import { BotSettings } from '@prisma/client';
import { BRAND_DEFAULTS } from '../config/constants';
import { isValidHttpUrl, truncate } from './format';

interface CachedAsset {
  buffer: Buffer;
  ext: string;
  expiresAt: number;
}

const imageCache = new Map<string, CachedAsset>();
const CACHE_TTL_MS = 10 * 60_000; // 10 minutes

/**
 * Downloads and caches remote logo/banner images in memory so every Components V2 card
 * attaches them permanently (never expires even for Discord CDN URLs) in < 5ms after warm-up.
 */
export async function fetchCachedAttachment(
  url: string,
  baseName: string,
): Promise<{ attachment: AttachmentBuilder; refUrl: string } | null> {
  if (!isValidHttpUrl(url)) return null;

  const now = Date.now();
  const cached = imageCache.get(url);
  if (cached && cached.expiresAt > now) {
    const filename = `${baseName}.${cached.ext}`;
    return {
      attachment: new AttachmentBuilder(cached.buffer, { name: filename }),
      refUrl: `attachment://${filename}`,
    };
  }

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
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length === 0 || buffer.length > 8 * 1024 * 1024) return null;

    imageCache.set(url, { buffer, ext, expiresAt: now + CACHE_TTL_MS });
    const filename = `${baseName}.${ext}`;
    return {
      attachment: new AttachmentBuilder(buffer, { name: filename }),
      refUrl: `attachment://${filename}`,
    };
  } catch {
    return null;
  }
}

export interface StudioCardField {
  label: string;
  value: string;
}

export interface StudioCardOptions {
  settings?: Partial<BotSettings> | null;
  /** Optional accent bar hex color integer (e.g. 0x10b981 for completed invoice green). */
  accentColor?: number;
  /** Mention / notification text shown right above the dark card (replaces legacy `content`). */
  topText?: string;
  /** Card title rendered as Markdown H2 (`## ...`). */
  title: string;
  /** Optional subtitle line directly under title (e.g. `> 🎫 \`-\` **Subtitle**`). */
  subtitle?: string;
  /** Optional main description body. */
  description?: string;
  /** Optional ANSI code-block highlight lines. */
  ansiLines?: string[];
  /** Clean full-width key/value rows (no cramped 3-column wrapping). */
  fields?: StudioCardField[];
  /** Show Store Logo thumbnail on top-right (default: true). */
  includeLogo?: boolean;
  /** Override thumbnail URL (e.g. user avatar). */
  customThumbnailUrl?: string | null;
  /** Optional Store banner preset. */
  bannerType?: 'store' | 'ticket' | 'invoice' | 'feedback' | 'none';
  /** Direct PNG/JPG Buffer attachment displayed inside full-width rounded MediaGallery (e.g. VietQR). */
  imageBuffer?: { buffer: Buffer; filename: string; description?: string };
  /** External image URL displayed inside MediaGallery (auto-fetched & attached when possible). */
  customImageUrl?: string | null;
  /** Subtle footer note (`-# ...`) at the bottom of the card. */
  footer?: string;
  /** Action rows (Buttons / Select Menus) placed neatly inside the bottom of the card. */
  actionRows?: Array<ActionRowBuilder<ButtonBuilder> | ActionRowBuilder<StringSelectMenuBuilder>>;
  /** Additional file attachments (e.g. HTML transcripts). */
  extraFiles?: AttachmentBuilder[];
}

export interface StudioCardResult {
  flags: typeof MessageFlags.IsComponentsV2;
  components: Array<TextDisplayBuilder | ContainerBuilder>;
  files: AttachmentBuilder[];
}

/**
 * Builds a sleek, modern Discord Components V2 Studio Card consistent with the AngelOfBKM Ticket Panel.
 */
export async function buildStudioCard(options: StudioCardOptions): Promise<StudioCardResult> {
  const settings = options.settings;
  const storeName = settings?.storeName || BRAND_DEFAULTS.storeName;
  const systemName = settings?.systemName || BRAND_DEFAULTS.systemName;

  const files: AttachmentBuilder[] = [...(options.extraFiles || [])];

  // 1. Resolve Thumbnail (custom avatar or Store Logo)
  let thumbRefUrl: string | null = null;
  if (options.customThumbnailUrl && isValidHttpUrl(options.customThumbnailUrl)) {
    thumbRefUrl = options.customThumbnailUrl;
  } else if (options.includeLogo !== false && isValidHttpUrl(settings?.storeLogoUrl)) {
    const uploaded = await fetchCachedAttachment(settings!.storeLogoUrl!, 'store-logo');
    if (uploaded) {
      files.push(uploaded.attachment);
      thumbRefUrl = uploaded.refUrl;
    } else {
      thumbRefUrl = settings!.storeLogoUrl!;
    }
  }

  // 2. Resolve Main Image / Banner (direct buffer like VietQR PNG, custom URL, or Store banner preset)
  let galleryRefUrl: string | null = null;
  let galleryDesc = storeName;

  if (options.imageBuffer) {
    files.push(new AttachmentBuilder(options.imageBuffer.buffer, { name: options.imageBuffer.filename }));
    galleryRefUrl = `attachment://${options.imageBuffer.filename}`;
    galleryDesc = options.imageBuffer.description || storeName;
  } else {
    let rawBanner: string | null = options.customImageUrl || null;
    if (!rawBanner && options.bannerType && options.bannerType !== 'none') {
      if (options.bannerType === 'store') rawBanner = settings?.storeBannerUrl || null;
      else if (options.bannerType === 'ticket') rawBanner = settings?.ticketBannerUrl || settings?.storeBannerUrl || null;
      else if (options.bannerType === 'invoice') rawBanner = settings?.invoiceBannerUrl || null;
      else if (options.bannerType === 'feedback') rawBanner = settings?.feedbackBannerUrl || null;
    }
    if (rawBanner && isValidHttpUrl(rawBanner)) {
      const uploaded = await fetchCachedAttachment(rawBanner, `card-banner-${options.bannerType || 'img'}`);
      if (uploaded) {
        files.push(uploaded.attachment);
        galleryRefUrl = uploaded.refUrl;
      } else {
        galleryRefUrl = rawBanner;
      }
    }
  }

  const container = new ContainerBuilder();
  if (typeof options.accentColor === 'number') {
    container.setAccentColor(options.accentColor);
  }

  // Header Section
  const headerLines = [`## ${truncate(options.title, 220)}`];
  if (options.subtitle) headerLines.push(options.subtitle);
  const headerDisplay = new TextDisplayBuilder().setContent(headerLines.join('\n'));

  if (thumbRefUrl) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(headerDisplay)
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(thumbRefUrl).setDescription(`${storeName} Logo`)),
    );
  } else {
    container.addTextDisplayComponents(headerDisplay);
  }

  // Body content (description + fields + ANSI box)
  const bodyBlocks: string[] = [];
  if (options.description) {
    bodyBlocks.push(truncate(options.description, 3200));
  }
  if (options.fields && options.fields.length > 0) {
    const fieldLines = options.fields
      .filter((f) => f.label && f.value)
      .map((f) => `${f.label}: ${f.value}`);
    if (fieldLines.length > 0) {
      bodyBlocks.push(fieldLines.join('\n'));
    }
  }
  if (options.ansiLines && options.ansiLines.length > 0) {
    bodyBlocks.push(['```ansi', ...options.ansiLines, '```'].join('\n'));
  }

  if (bodyBlocks.length > 0) {
    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    );
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(truncate(bodyBlocks.join('\n\n'), 3900)));
  }

  // Media Gallery (VietQR or Banner)
  if (galleryRefUrl) {
    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    );
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL(galleryRefUrl).setDescription(truncate(galleryDesc, 200)),
      ),
    );
  }

  // Action Rows inside container
  if (options.actionRows && options.actionRows.length > 0) {
    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    );
    for (const row of options.actionRows.slice(0, 5)) {
      if (row instanceof ActionRowBuilder) {
        container.addActionRowComponents(row as ActionRowBuilder<ButtonBuilder> & ActionRowBuilder<StringSelectMenuBuilder>);
      }
    }
  }

  // Subtle footer line
  const footerText = options.footer || `${storeName} • ${systemName}`;
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${truncate(footerText, 240)}`));

  const topComponents: Array<TextDisplayBuilder | ContainerBuilder> = [];
  if (options.topText && options.topText.trim()) {
    topComponents.push(new TextDisplayBuilder().setContent(truncate(options.topText.trim(), 1000)));
  }
  topComponents.push(container);

  return {
    flags: MessageFlags.IsComponentsV2,
    components: topComponents,
    files,
  };
}

export function asMessagePayload(card: StudioCardResult): MessageCreateOptions {
  return {
    flags: card.flags,
    components: card.components,
    ...(card.files.length > 0 ? { files: card.files } : {}),
  };
}

export function asReplyPayload(card: StudioCardResult, ephemeral = false): InteractionReplyOptions {
  return {
    flags: ephemeral ? [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2] : MessageFlags.IsComponentsV2,
    components: card.components,
    ...(card.files.length > 0 ? { files: card.files } : {}),
  };
}

export function asEditReplyPayload(card: StudioCardResult): InteractionEditReplyOptions {
  return {
    flags: MessageFlags.IsComponentsV2,
    components: card.components,
    ...(card.files.length > 0 ? { files: card.files } : {}),
  };
}
