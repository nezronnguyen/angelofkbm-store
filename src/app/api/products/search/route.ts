import { NextResponse } from "next/server";
import { getProducts } from "@/lib/data/marketplace";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";
  if (q.length < 1) {
    return NextResponse.json({ suggestions: [] });
  }

  const results = await getProducts({ search: q, sort: "popular" });
  const suggestions = results.slice(0, 6).map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    categoryName: p.categoryName,
    marketplace: p.marketplace,
    priceCents: p.priceCents,
    isFree: p.isFree,
    thumbnailUrl: p.thumbnailUrl,
    frameworks: p.frameworks.slice(0, 2),
  }));

  return NextResponse.json({ suggestions });
}
