import { ColorResolvable, EmbedBuilder } from 'discord.js';
import { BotSettings } from '@prisma/client';
import { BRAND_DEFAULTS } from '../config/constants';
import { isValidHttpUrl, safeJsonParse } from './format';

export interface EmbedColorScheme {
  primary: string;
  secondary: string;
  silver: string;
  success: string;
  warning: string;
  danger: string;
  ticket: string;
  invoice: string;
  feedback: string;
}

export function getEmbedColors(settings?: Partial<BotSettings> | null): EmbedColorScheme {
  const parsed = safeJsonParse<Partial<EmbedColorScheme>>(settings?.embedColorsJson, {});
  return {
    primary: parsed.primary || BRAND_DEFAULTS.colors.primary,
    secondary: parsed.secondary || BRAND_DEFAULTS.colors.secondary,
    silver: parsed.silver || BRAND_DEFAULTS.colors.silver,
    success: parsed.success || BRAND_DEFAULTS.colors.success,
    warning: parsed.warning || BRAND_DEFAULTS.colors.warning,
    danger: parsed.danger || BRAND_DEFAULTS.colors.danger,
    ticket: parsed.ticket || BRAND_DEFAULTS.colors.ticket,
    invoice: parsed.invoice || BRAND_DEFAULTS.colors.invoice,
    feedback: parsed.feedback || BRAND_DEFAULTS.colors.feedback,
  };
}

export function parseColor(hex?: string | null, fallback = BRAND_DEFAULTS.colors.primary): ColorResolvable {
  if (hex && /^#?[0-9a-fA-F]{6}$/.test(hex.trim())) {
    const normalized = hex.trim().startsWith('#') ? hex.trim() : `#${hex.trim()}`;
    return normalized as ColorResolvable;
  }
  return fallback as ColorResolvable;
}

export interface BrandEmbedOptions {
  colorType?: keyof EmbedColorScheme;
  customColor?: string | null;
  title?: string;
  description?: string;
  includeThumbnail?: boolean;
  bannerType?: 'store' | 'ticket' | 'invoice' | 'feedback' | 'none';
  customBannerUrl?: string | null;
  footerText?: string;
  timestamp?: boolean;
}

export function createBrandEmbed(
  settings?: Partial<BotSettings> | null,
  options: BrandEmbedOptions = {},
): EmbedBuilder {
  const colors = getEmbedColors(settings);
  const storeName = settings?.storeName || BRAND_DEFAULTS.storeName;
  const systemName = settings?.systemName || BRAND_DEFAULTS.systemName;
  const colorHex = options.customColor || colors[options.colorType || 'primary'];

  const embed = new EmbedBuilder().setColor(parseColor(colorHex));

  if (options.title) embed.setTitle(options.title);
  if (options.description) embed.setDescription(options.description);

  if (options.includeThumbnail !== false && isValidHttpUrl(settings?.storeLogoUrl)) {
    embed.setThumbnail(settings!.storeLogoUrl!);
  }

  let bannerUrl = options.customBannerUrl || null;
  if (!bannerUrl && options.bannerType && options.bannerType !== 'none') {
    if (options.bannerType === 'store') bannerUrl = settings?.storeBannerUrl || null;
    else if (options.bannerType === 'ticket') bannerUrl = settings?.ticketBannerUrl || settings?.storeBannerUrl || null;
    else if (options.bannerType === 'invoice') bannerUrl = settings?.invoiceBannerUrl || null;
    else if (options.bannerType === 'feedback') bannerUrl = settings?.feedbackBannerUrl || null;
  }
  if (isValidHttpUrl(bannerUrl)) {
    embed.setImage(bannerUrl!);
  }

  const footerText = options.footerText || `${storeName} • ${systemName}`;
  embed.setFooter({
    text: footerText,
    iconURL: isValidHttpUrl(settings?.storeLogoUrl) ? settings!.storeLogoUrl! : undefined,
  });

  if (options.timestamp !== false) {
    embed.setTimestamp();
  }

  return embed;
}
