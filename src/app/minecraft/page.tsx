import type { Metadata } from "next";
import { getCategories, getProducts } from "@/lib/data/marketplace";
import { MarketplaceExplorer } from "@/components/marketplace/MarketplaceExplorer";

export const metadata: Metadata = {
  title: "Minecraft Marketplace — Mods, Modpacks, Plugins, Shaders & Server Setups",
  description:
    "Shop high-TPS Minecraft mods, RPG modpacks, Paper & Spigot plugins, dark UI resource packs, shaders, lobby maps, and turnkey server setups for Forge, Fabric, NeoForge, Paper, and Spigot.",
};

export default async function MinecraftPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; search?: string }>;
}) {
  const params = await searchParams;
  const [products, categories] = await Promise.all([
    getProducts({ marketplace: "MINECRAFT", sort: "newest" }),
    getCategories("MINECRAFT"),
  ]);

  return (
    <MarketplaceExplorer
      badgeText="Minecraft Mods & Services"
      title="Minecraft Marketplace"
      subtitle="Curated modpacks, Java 21 mods, async Paper/Spigot plugins, resource packs, shaders, hub maps, and turnkey SMP network setups."
      products={products}
      categories={categories}
      frameworkOptions={["Forge", "Fabric", "NeoForge", "Paper", "Spigot"]}
      frameworkLabel="Loader / Server Compatibility"
      initialCategory={params.category || "all"}
      initialSearch={params.search || ""}
    />
  );
}
