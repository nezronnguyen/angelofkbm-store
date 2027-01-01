import { env } from '../../config/env';
import { logger } from '../../utils/logger';

export interface WebsiteProductItem {
  id: string;
  name: string;
  price?: number | string | null;
  category?: string;
  url?: string;
  imageUrl?: string;
  description?: string;
}

interface RawWebsiteProduct {
  id?: string | number;
  slug?: string;
  name?: string;
  price?: number | string | null;
  priceCents?: number | null;
  isFree?: boolean;
  category?: string;
  categorySlug?: string;
  categoryName?: string;
  marketplace?: string;
  url?: string;
  thumbnailUrl?: string | null;
  imageUrl?: string | null;
  shortDescription?: string | null;
  description?: string | null;
}

export interface IWebsiteCatalogAdapter {
  isConfigured(): boolean;
  getWebsiteUrl(): string | null;
  fetchProducts(): Promise<WebsiteProductItem[]>;
}

/**
 * Adapter for live-syncing products from the AngelOfBKM Studio Website
 * (e.g. https://angelofkbm-store.vercel.app/api/products) directly into Discord Purchase Tickets!
 */
export class HttpWebsiteCatalogAdapter implements IWebsiteCatalogAdapter {
  isConfigured(): boolean {
    const api = (process.env.STORE_WEBSITE_API_URL || env.STORE_WEBSITE_API_URL || '').trim();
    return api.startsWith('http://') || api.startsWith('https://');
  }

  getWebsiteUrl(): string | null {
    const url = (process.env.STORE_WEBSITE_URL || env.STORE_WEBSITE_URL || '').trim().replace(/\/$/, '');
    return url.startsWith('http://') || url.startsWith('https://') ? url : null;
  }

  private toAbsoluteUrl(rawUrl?: string | null): string | undefined {
    if (!rawUrl) return undefined;
    const trimmed = rawUrl.trim();
    if (!trimmed) return undefined;
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    const base = this.getWebsiteUrl();
    if (!base) return undefined;
    return `${base}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
  }

  private normalizeItem(raw: RawWebsiteProduct): WebsiteProductItem | null {
    const name = String(raw.name || '').trim();
    if (!name) return null;

    const base = this.getWebsiteUrl();
    const url =
      this.toAbsoluteUrl(raw.url) ||
      (raw.slug && base ? `${base}/product/${raw.slug}` : base || undefined);
    const imageUrl = this.toAbsoluteUrl(raw.imageUrl || raw.thumbnailUrl);

    // Preserve explicit VND/contact price if provided; otherwise handle Next.js website priceCents / isFree
    let price: number | string | null = raw.price ?? null;
    if (price === null && typeof raw.priceCents === 'number') {
      if (raw.isFree || raw.priceCents <= 0) {
        price = 'Liên hệ Discord';
      } else {
        // Website currently stores USD cents (e.g. 2999 = $29.99); show contact quote for Staff VND pricing
        price = raw.priceCents >= 100000 ? raw.priceCents : 'Liên hệ Discord';
      }
    }

    const categoryHint = [raw.category, raw.categorySlug, raw.categoryName, raw.marketplace, name]
      .filter(Boolean)
      .join(' ');

    return {
      id: String(raw.id || raw.slug || name.slice(0, 32)),
      name,
      price,
      category: categoryHint || undefined,
      url,
      imageUrl,
      description: (raw.shortDescription || raw.description || undefined) ?? undefined,
    };
  }

  async fetchProducts(): Promise<WebsiteProductItem[]> {
    const api = (process.env.STORE_WEBSITE_API_URL || env.STORE_WEBSITE_API_URL || '').trim();
    if (!api.startsWith('http')) return [];

    try {
      const headers: Record<string, string> = { Accept: 'application/json' };
      const apiKey = (process.env.STORE_WEBSITE_API_KEY || env.STORE_WEBSITE_API_KEY || '').trim();
      if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

      const res = await fetch(api, { headers, signal: AbortSignal.timeout(5000) });
      if (!res.ok) return [];
      const data = (await res.json()) as unknown;
      const list: RawWebsiteProduct[] = Array.isArray(data)
        ? (data as RawWebsiteProduct[])
        : data && typeof data === 'object' && Array.isArray((data as { products?: unknown[] }).products)
          ? ((data as { products: RawWebsiteProduct[] }).products)
          : [];

      return list
        .map((item) => this.normalizeItem(item))
        .filter((item): item is WebsiteProductItem => item !== null);
    } catch (err) {
      logger.warn('Failed to fetch products from external store website API', { error: String(err) });
      return [];
    }
  }
}

export const websiteCatalogAdapter: IWebsiteCatalogAdapter = new HttpWebsiteCatalogAdapter();
