import type { Metadata } from "next";
import { getCategories, getProducts } from "@/lib/data/marketplace";
import { MarketplaceExplorer } from "@/components/marketplace/MarketplaceExplorer";

export const metadata: Metadata = {
  title: "Gian Hàng Minecraft — Modpack, Plugin, Shaders & Setup Server",
  description:
    "Kho Minecraft Modpack, Plugin Paper/Spigot, Shaders, Resource Pack và gói cài đặt Server chuyên nghiệp cho Forge, Fabric, NeoForge, Paper.",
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
      badgeText="Minecraft Modpack & Dịch Vụ"
      title="Gian Hàng Minecraft"
      subtitle="Modpack RPG tối ưu FPS, Mods Java 21, Plugins Paper/Spigot, Shaders, Map Sảnh và gói Setup Server SMP hoàn chỉnh."
      products={products}
      categories={categories}
      frameworkOptions={["Forge", "Fabric", "NeoForge", "Paper", "Spigot"]}
      frameworkLabel="Loader / Phiên bản Server"
      initialCategory={params.category || "all"}
      initialSearch={params.search || ""}
    />
  );
}
