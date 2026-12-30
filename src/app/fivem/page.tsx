import type { Metadata } from "next";
import { getCategories, getProducts } from "@/lib/data/marketplace";
import { MarketplaceExplorer } from "@/components/marketplace/MarketplaceExplorer";

export const metadata: Metadata = {
  title: "FiveM Marketplace — Scripts, MLOs, Vehicles, EUP & Anticheat",
  description:
    "Browse optimized FiveM scripts, MLO interiors, custom vehicles, EUP clothing, desktop launchers, anticheat cores, and turnkey server bases for ESX, QBCore, QBOX, OX, and Standalone.",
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
      badgeText="FiveM Development & Resources"
      title="FiveM Marketplace"
      subtitle="Low-resmon scripts, portal-baked MLOs, lore-friendly vehicles, tactical EUP, branded launchers, anticheat cores, and turnkey server files."
      products={products}
      categories={categories}
      frameworkOptions={["ESX", "QBCore", "QBOX", "OX", "Standalone"]}
      frameworkLabel="Framework Support"
      initialCategory={params.category || "all"}
      initialSearch={params.search || ""}
    />
  );
}
