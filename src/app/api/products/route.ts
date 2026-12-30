import { NextResponse } from "next/server";
import { getProducts } from "@/lib/data/marketplace";
import type { MarketplaceSectionKey, StoreFilterParams } from "@/types/marketplace";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const marketplace = searchParams.get("marketplace") as MarketplaceSectionKey | null;
  const pricing = searchParams.get("pricing") as StoreFilterParams["pricing"] | null;
  const sort = searchParams.get("sort") as StoreFilterParams["sort"] | null;
  const minRatingRaw = searchParams.get("minRating");
  const maxPriceRaw = searchParams.get("maxPriceCents");

  const products = await getProducts({
    marketplace: marketplace || undefined,
    category: searchParams.get("category") || undefined,
    search: searchParams.get("search") || undefined,
    framework: searchParams.get("framework") || undefined,
    compatibility: searchParams.get("compatibility") || undefined,
    pricing: pricing || "all",
    minRating: minRatingRaw ? Number(minRatingRaw) : undefined,
    maxPriceCents: maxPriceRaw ? Number(maxPriceRaw) : undefined,
    sort: sort || "newest",
  });

  return NextResponse.json({ products, total: products.length });
}
