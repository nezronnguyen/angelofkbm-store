import type { Metadata } from "next";
import { getCategories, getProducts } from "@/lib/data/marketplace";
import { MarketplaceExplorer } from "@/components/marketplace/MarketplaceExplorer";
import { tr } from "@/lib/i18n";
import { getServerPreferences } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Gian Hàng Tổng Hợp | Store",
  description:
    "Khám phá toàn bộ sản phẩm FiveM Launcher, Scripts, Maps/MLO, Minecraft Modpack, Discord Bot & Dịch vụ Cày Thuê của ANGELOFBKM STUDIO.",
};

export default async function StorePage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; category?: string }>;
}) {
  const [params, products, categories, prefs] = await Promise.all([
    searchParams,
    getProducts({ sort: "newest" }),
    getCategories(),
    getServerPreferences(),
  ]);
  const t = (vi: string, en: string) => tr(prefs.locale, vi, en);

  return (
    <MarketplaceExplorer
      badgeText={t("Gian Hàng Tổng Hợp", "All-In-One Store")}
      title={t(
        "Khám Phá Gian Hàng ANGELOFBKM STUDIO",
        "Explore ANGELOFBKM STUDIO Marketplace"
      )}
      subtitle={t(
        "Tìm kiếm & lọc nhanh theo danh mục FiveM, Minecraft Modpack, Dịch vụ Cày Thuê, Discord Bot và Thiết kế theo yêu cầu.",
        "Browse and filter FiveM Scripts & Launchers, Minecraft Modpacks, Safe Boosting, Discord Bots, and Custom Studio Services."
      )}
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
      frameworkLabel={t("Framework / Nền tảng", "Framework / Platform")}
      initialSearch={params.search || ""}
      initialCategory={params.category || "all"}
    />
  );
}
