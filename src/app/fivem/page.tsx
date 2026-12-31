import type { Metadata } from "next";
import { getCategories, getProducts } from "@/lib/data/marketplace";
import { MarketplaceExplorer } from "@/components/marketplace/MarketplaceExplorer";
import { tr } from "@/lib/i18n";
import { getServerPreferences } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "FiveM — Launcher, Scripts, Maps/MLO, UI & Anticheat",
  description:
    "Kho tài nguyên FiveM tối ưu hiệu năng: Scripts, Maps/MLO, Launcher, UI Launcher, Xe, EUP & hệ thống Anticheat cho ESX, QBCore, QBOX, OX.",
};

export default async function FiveMPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; search?: string }>;
}) {
  const [params, products, categories, prefs] = await Promise.all([
    searchParams,
    getProducts({ marketplace: "FIVEM", sort: "newest" }),
    getCategories("FIVEM"),
    getServerPreferences(),
  ]);
  const t = (vi: string, en: string) => tr(prefs.locale, vi, en);

  return (
    <MarketplaceExplorer
      badgeText={t("Tài Nguyên FiveM", "FiveM Resources")}
      title={t("Gian Hàng FiveM", "FiveM Marketplace")}
      subtitle={t(
        "Launcher FiveM chính chủ, UI Launcher, Scripts tối ưu resmon 0.01ms, Maps/MLO, Xe, EUP và Anticheat cho ESX / QBCore / QBOX / OX.",
        "Custom FiveM Launchers, Launcher UI, 0.01ms Scripts, Maps/MLO, Vehicles, EUP & Anticheat built for ESX, QBCore, QBOX & OX."
      )}
      products={products}
      categories={categories}
      frameworkOptions={["ESX", "QBCore", "QBOX", "OX", "Standalone"]}
      frameworkLabel={t("Hỗ trợ Framework", "Framework Support")}
      initialCategory={params.category || "all"}
      initialSearch={params.search || ""}
    />
  );
}
