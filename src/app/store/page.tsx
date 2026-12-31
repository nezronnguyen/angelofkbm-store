import type { Metadata } from "next";
import { getCategories, getProducts } from "@/lib/data/marketplace";
import { MarketplaceExplorer } from "@/components/marketplace/MarketplaceExplorer";

export const metadata: Metadata = {
  title: "Gian Hàng Tổng Hợp",
  description:
    "Khám phá toàn bộ sản phẩm FiveM Launcher, Scripts, Maps/MLO, Minecraft Modpack, Discord Bot & Dịch vụ Cày Thuê của ANGELOFBKM STUDIO.",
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
      badgeText="Gian Hàng Tổng Hợp"
      title="Khám Phá Gian Hàng ANGELOFBKM STUDIO"
      subtitle="Tìm kiếm & lọc nhanh theo danh mục FiveM, Minecraft Modpack, Dịch vụ Cày Thuê, Discord Bot và Thiết kế theo yêu cầu."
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
      frameworkLabel="Framework / Nền tảng"
      initialSearch={params.search || ""}
      initialCategory={params.category || "all"}
    />
  );
}
