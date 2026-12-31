export type Locale = "vi" | "en";
export type Currency = "VND" | "USD";

export const LOCALE_COOKIE = "aobkm_locale";
export const CURRENCY_COOKIE = "aobkm_currency";

export const DEFAULT_LOCALE: Locale = "vi";
export const DEFAULT_CURRENCY: Currency = "VND";

const envRate = Number(process.env.NEXT_PUBLIC_USD_TO_VND_RATE);
export const USD_TO_VND_RATE =
  Number.isFinite(envRate) && envRate > 0 ? envRate : 25000;

export function normalizeLocale(value?: string | null): Locale {
  return value === "en" ? "en" : "vi";
}

export function normalizeCurrency(value?: string | null): Currency {
  return value === "USD" ? "USD" : "VND";
}

export function centsToVnd(cents: number): number {
  if (cents <= 0) return 0;
  const raw = Math.round((cents / 100) * USD_TO_VND_RATE);
  if (raw >= 1000) {
    return Math.round(raw / 1000) * 1000;
  }
  return raw;
}

export function formatMoney(
  cents: number,
  currency: Currency = DEFAULT_CURRENCY,
  locale: Locale = DEFAULT_LOCALE,
  options?: { isFree?: boolean; exact?: boolean }
): string {
  if (options?.isFree || cents <= 0) {
    return locale === "vi" ? "MIỄN PHÍ" : "FREE";
  }

  if (currency === "VND") {
    const vnd = centsToVnd(cents);
    return `${new Intl.NumberFormat("vi-VN").format(vnd)}₫`;
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: options?.exact ? 2 : cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

export function formatDateLocalized(
  input: string | Date,
  locale: Locale = DEFAULT_LOCALE
): string {
  const date = typeof input === "string" ? new Date(input) : input;
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
    day: "2-digit",
    month: locale === "vi" ? "2-digit" : "short",
    year: "numeric",
  }).format(date);
}

export function getMarketplaceLabelLocalized(
  marketplace: string,
  locale: Locale = DEFAULT_LOCALE
): string {
  const vi = locale === "vi";
  switch (marketplace) {
    case "FIVEM":
      return "FiveM";
    case "MINECRAFT":
      return "Minecraft";
    case "ROBLOX":
      return vi ? "Dịch Vụ Cày Thuê" : "Roblox Services";
    case "DISCORD_STORE":
      return "Discord Store";
    case "SERVICES":
      return vi ? "Dịch Vụ Thiết Kế" : "Custom Services";
    case "DIGITAL":
      return vi ? "Sản Phẩm Số" : "Digital Products";
    default:
      return vi ? "Gian Hàng" : "Store";
  }
}

export function tr(locale: Locale, vi: string, en: string): string {
  return locale === "vi" ? vi : en;
}
