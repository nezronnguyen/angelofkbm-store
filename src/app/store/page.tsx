import type { Metadata } from "next";
import { getCategories, getProducts } from "@/lib/data/marketplace";
import { MarketplaceExplorer } from "@/components/marketplace/MarketplaceExplorer";

export const metadata: Metadata = {
  title: "Explore Marketplace",
  description:
    "Browse every FiveM script, MLO, Minecraft modpack, Roblox co-op service, Discord Store exclusive, and custom engineering release at ANGELOFKBM STORE.",
};

export default async function StorePage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; category?: string }>;
}) {
  const params = await searchParams;
  const [products, categories] = await Promise.all([
    getProducts({ sort: "newest" }),
    getCategories(),
  ]);

  return (
    <MarketplaceExplorer
      badgeText="Unified Storefront"
      title="Explore ANGELOFKBM Marketplace"
      subtitle="Search and filter across FiveM, Minecraft, Roblox Services, Discord Store exclusives, and studio development packages."
      products={products}
      categories={categories}
      frameworkOptions={[
        "QBCore",
        "QBOX",
        "ESX",
        "OX",
        "Standalone",
        "Forge",
        "Fabric",
        "NeoForge",
        "Paper",
        "Spigot",
      ]}
      frameworkLabel="Framework / Loader"
      initialSearch={params.search || ""}
      initialCategory={params.category || "all"}
    />
  );
}
