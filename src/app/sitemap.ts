import type { MetadataRoute } from "next";
import { getProducts } from "@/lib/data/marketplace";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "https://angelofkbm-store.vercel.app");

  const staticRoutes = [
    "",
    "/store",
    "/fivem",
    "/minecraft",
    "/roblox",
    "/discord-store",
    "/services",
    "/community",
    "/support",
    "/legal/terms",
    "/legal/privacy",
    "/legal/refunds",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" ? ("daily" as const) : ("weekly" as const),
    priority: route === "" ? 1 : 0.8,
  }));

  const products = await getProducts();
  const productRoutes = products.map((p) => ({
    url: `${baseUrl}/product/${p.slug}`,
    lastModified: new Date(p.createdAt),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  return [...staticRoutes, ...productRoutes];
}
