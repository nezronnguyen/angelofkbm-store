import type { Metadata } from "next";
import { getCategories, getProducts } from "@/lib/data/marketplace";
import { MarketplaceExplorer } from "@/components/marketplace/MarketplaceExplorer";

export const metadata: Metadata = {
  title: "Gian Hàng FiveM — Launcher, Scripts, Maps/MLO, UI & Anticheat",
  description:
    "Kho tài nguyên FiveM tối ưu hiệu năng: Scripts, Maps/MLO, Launcher, UI Launcher, Xe, EUP & hệ thống Anticheat cho ESX, QBCore, QBOX, OX.",
};

export default async function FiveMPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; search?: string }>;
}) {
  const params = await searchParams;
  const [products, categories] = await Promise.all([
    getProducts({ marketplace: "FIVEM", sort: "newest" }),
    getCategories("FIVEM"),
  ]);

  return (
    <MarketplaceExplorer
      badgeText="Tài Nguyên FiveM"
      title="Gian Hàng FiveM"
      subtitle="Launcher FiveM chính chủ, UI Launcher, Scripts tối ưu resmon 0.01ms, Maps/MLO, Xe, EUP và Anticheat cho ESX / QBCore / QBOX / OX."
      products={products}
      categories={categories}
      frameworkOptions={["ESX", "QBCore", "QBOX", "OX", "Standalone"]}
      frameworkLabel="Hỗ trợ Framework"
      initialCategory={params.category || "all"}
      initialSearch={params.search || ""}
    />
  );
}
