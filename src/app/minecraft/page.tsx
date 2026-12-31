import type { Metadata } from "next";
import { getCategories, getProducts } from "@/lib/data/marketplace";
import { MarketplaceExplorer } from "@/components/marketplace/MarketplaceExplorer";
import { tr } from "@/lib/i18n";
import { getServerPreferences } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Minecraft — Modpack, Plugin, Shaders & Server Setup",
  description:
    "Kho Minecraft Modpack, Plugin Paper/Spigot, Shaders, Resource Pack và gói cài đặt Server chuyên nghiệp cho Forge, Fabric, NeoForge, Paper.",
};

export default async function MinecraftPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; search?: string }>;
}) {
  const [params, products, categories, prefs] = await Promise.all([
    searchParams,
    getProducts({ marketplace: "MINECRAFT", sort: "newest" }),
    getCategories("MINECRAFT"),
    getServerPreferences(),
  ]);
  const t = (vi: string, en: string) => tr(prefs.locale, vi, en);

  return (
    <MarketplaceExplorer
      badgeText={t("Minecraft Modpack & Dịch Vụ", "Minecraft Modpacks & Setups")}
      title={t("Gian Hàng Minecraft", "Minecraft Marketplace")}
      subtitle={t(
        "Modpack RPG tối ưu FPS, Mods Java 21, Plugins Paper/Spigot, Shaders, Map Sảnh và gói Setup Server SMP hoàn chỉnh.",
        "FPS-optimized RPG Modpacks, Java 21 Mods, Paper/Spigot Plugins, Shaders, Lobby Maps & Turnkey SMP Server Setups."
      )}
      products={products}
      categories={categories}
      frameworkOptions={["Forge", "Fabric", "NeoForge", "Paper", "Spigot"]}
      frameworkLabel={t("Loader / Phiên bản Server", "Loader / Server Platform")}
      initialCategory={params.category || "all"}
      initialSearch={params.search || ""}
    />
  );
}
