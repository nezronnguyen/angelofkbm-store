import type { Metadata } from "next";
import { getCategories, getProducts } from "@/lib/data/marketplace";
import { MarketplaceExplorer } from "@/components/marketplace/MarketplaceExplorer";
import { tr } from "@/lib/i18n";
import { getServerPreferences } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "All Releases | Kho Tài Nguyên",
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
    <div className="min-h-screen bg-black pb-12">
      <MarketplaceExplorer
        id="all-releases"
        embedded
        badgeText={t("Kho Danh Sách Tài Nguyên", "Release Catalog")}
        title={t("Tất Cả Sản Phẩm", "All Releases")}
        subtitle={t(
          "Lọc theo danh mục, mức giá, framework và bấm trực tiếp vào bất kỳ sản phẩm nào để xem Video Demo, bình luận & liên kết bài đăng Discord.",
          "Filter by category, pricing, or framework — click any release to launch the Cinema Preview Modal."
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
    </div>
  );
}
