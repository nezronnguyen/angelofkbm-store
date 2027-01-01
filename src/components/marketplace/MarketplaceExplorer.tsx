"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Filter,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { useStore } from "@/components/providers/StoreProvider";
import { cn } from "@/lib/utils";
import type { CategoryDTO, ProductDTO } from "@/types/marketplace";

interface MarketplaceExplorerProps {
  id?: string;
  title: string;
  subtitle: string;
  badgeText?: string;
  products: ProductDTO[];
  categories: CategoryDTO[];
  frameworkOptions?: string[];
  frameworkLabel?: string;
  initialSearch?: string;
  initialCategory?: string;
  accentNote?: React.ReactNode;
  embedded?: boolean;
}

export function MarketplaceExplorer({
  id,
  title,
  subtitle,
  badgeText,
  products,
  categories,
  frameworkOptions = [],
  frameworkLabel,
  initialSearch = "",
  initialCategory = "all",
  accentNote,
  embedded = false,
}: MarketplaceExplorerProps) {
  const { formatMoney, t } = useStore();
  const [search, setSearch] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedFramework, setSelectedFramework] = useState("all");
  const [pricing, setPricing] = useState<"all" | "paid" | "free">("all");
  const [minRating, setMinRating] = useState<number>(0);
  const [maxPriceDollars, setMaxPriceDollars] = useState<number>(300);
  const [sort, setSort] = useState<
    "newest" | "popular" | "rating" | "price_asc" | "price_desc"
  >("newest");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const resolvedFrameworkLabel =
    frameworkLabel || t("Framework / Tương thích", "Framework / Compatibility");

  const filtered = useMemo(() => {
    let list = [...products];

    if (selectedCategory !== "all") {
      list = list.filter(
        (p) =>
          p.categorySlug === selectedCategory ||
          p.categoryId === selectedCategory
      );
    }

    if (selectedFramework !== "all") {
      const fw = selectedFramework.toLowerCase();
      list = list.filter(
        (p) =>
          p.frameworks.some((f) => f.toLowerCase() === fw) ||
          p.compatibility.some((c) => c.toLowerCase().includes(fw))
      );
    }

    if (pricing === "free") {
      list = list.filter((p) => p.isFree || p.priceCents === 0);
    } else if (pricing === "paid") {
      list = list.filter((p) => !p.isFree && p.priceCents > 0);
    }

    if (minRating > 0) {
      list = list.filter((p) => p.ratingAvg >= minRating);
    }

    if (maxPriceDollars < 300) {
      list = list.filter((p) => p.priceCents <= maxPriceDollars * 100);
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          p.tags.some((tag) => tag.toLowerCase().includes(q)) ||
          p.frameworks.some((f) => f.toLowerCase().includes(q))
      );
    }

    switch (sort) {
      case "popular":
        list.sort(
          (a, b) =>
            b.salesCount + b.downloadCount - (a.salesCount + a.downloadCount)
        );
        break;
      case "rating":
        list.sort(
          (a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount
        );
        break;
      case "price_asc":
        list.sort((a, b) => a.priceCents - b.priceCents);
        break;
      case "price_desc":
        list.sort((a, b) => b.priceCents - a.priceCents);
        break;
      case "newest":
      default:
        list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
        break;
    }

    return list;
  }, [
    products,
    selectedCategory,
    selectedFramework,
    pricing,
    minRating,
    maxPriceDollars,
    search,
    sort,
  ]);

  const hasActiveFilters =
    selectedCategory !== "all" ||
    selectedFramework !== "all" ||
    pricing !== "all" ||
    minRating > 0 ||
    maxPriceDollars < 300 ||
    search.trim().length > 0;

  function resetFilters() {
    setSearch("");
    setSelectedCategory("all");
    setSelectedFramework("all");
    setPricing("all");
    setMinRating(0);
    setMaxPriceDollars(300);
    setSort("newest");
  }

  const sidebarContent = (
    <div className="space-y-5">
      <div>
        <label className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/45">
          {t("Tìm Kiếm", "Search")}
        </label>
        <div className="relative mt-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Tên script, MLO, bot...", "Script, MLO, bot...")}
            className="h-9 w-full rounded-xl border border-white/10 bg-black/80 pl-9 pr-3 text-xs text-white placeholder-white/35 focus:border-[#E11D48] focus:outline-none"
          />
        </div>
      </div>

      {/* Pricing — Five-Vault Style */}
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/45">
          {t("Mức Giá", "Pricing")}
        </p>
        <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl border border-white/[0.08] bg-black/80 p-1">
          {(
            [
              { id: "all", label: t("Tất cả", "All") },
              { id: "paid", label: t("Trả phí", "Paid") },
              { id: "free", label: t("Miễn phí", "Free") },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setPricing(mode.id)}
              className={cn(
                "rounded-lg py-1.5 text-[11.5px] font-semibold transition",
                pricing === mode.id
                  ? "studio-gloss font-bold"
                  : "text-white/55 hover:text-white"
              )}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {categories.length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/45">
            {t("Danh Mục Gian Hàng", "Categories")}
          </p>
          <div className="mt-2 space-y-1">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={cn(
                "flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition",
                selectedCategory === "all"
                  ? "border border-white/20 bg-white/[0.09] text-white"
                  : "text-white/55 hover:bg-white/[0.04] hover:text-white"
              )}
            >
              <span>{t("Tất Cả Danh Mục", "All Releases")}</span>
              <span className="font-mono text-[11px] opacity-70">
                {products.length}
              </span>
            </button>
            {categories.map((cat) => {
              const count = products.filter(
                (p) => p.categorySlug === cat.slug || p.categoryId === cat.id
              ).length;
              const active = selectedCategory === cat.slug;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.slug)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition",
                    active
                      ? "border border-[#E11D48]/45 bg-[#E11D48]/15 text-white"
                      : "text-white/55 hover:bg-white/[0.04] hover:text-white"
                  )}
                >
                  <span className="truncate">{cat.name}</span>
                  <span className="font-mono text-[11px] opacity-70">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {frameworkOptions.length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/45">
            {resolvedFrameworkLabel}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedFramework("all")}
              className={cn(
                "rounded-lg px-2.5 py-1 text-[11px] font-semibold transition",
                selectedFramework === "all"
                  ? "studio-gloss font-bold"
                  : "border border-white/10 bg-black/70 text-white/55 hover:text-white"
              )}
            >
              {t("Tất cả", "All")}
            </button>
            {frameworkOptions.map((fw) => (
              <button
                key={fw}
                type="button"
                onClick={() =>
                  setSelectedFramework(selectedFramework === fw ? "all" : fw)
                }
                className={cn(
                  "rounded-lg px-2.5 py-1 text-[11px] font-semibold transition",
                  selectedFramework === fw
                    ? "bg-[#E11D48] text-white"
                    : "border border-white/10 bg-black/70 text-white/55 hover:border-white/25 hover:text-white"
                )}
              >
                {fw}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-bold uppercase tracking-[0.16em] text-white/45">
            {t("Giá Tối Đa", "Max Price")}
          </span>
          <span className="font-mono font-semibold text-white">
            {maxPriceDollars >= 300
              ? t("Tất cả", "Any")
              : formatMoney(maxPriceDollars * 100)}
          </span>
        </div>
        <input
          type="range"
          min={10}
          max={300}
          step={10}
          value={maxPriceDollars}
          onChange={(e) => setMaxPriceDollars(Number(e.target.value))}
          className="mt-2 w-full accent-[#E11D48]"
        />
      </div>

      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/45">
          {t("Đánh Giá Tối Thiểu", "Min Rating")}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[0, 4, 4.5, 4.8].map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => setMinRating(val)}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition",
                minRating === val
                  ? "bg-[#E11D48] text-white"
                  : "border border-white/10 bg-black/70 text-white/55 hover:text-white"
              )}
            >
              {val === 0 ? (
                t("Tất cả", "Any")
              ) : (
                <>
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {val}+
                </>
              )}
            </button>
          ))}
        </div>
      </div>

      {hasActiveFilters && (
        <button
          type="button"
          onClick={resetFilters}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] py-2 text-xs font-semibold text-white/80 transition hover:border-[#E11D48]/50 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t("Đặt Lại Bộ Lọc", "Reset Filters")}
        </button>
      )}
    </div>
  );

  const pillTabs = [
    { slug: "all", label: t("Tất Cả", "All Releases") },
    ...categories.slice(0, 8).map((c) => ({ slug: c.slug, label: c.name })),
  ];

  return (
    <section
      id={id}
      className={cn(
        "mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8",
        embedded ? "scroll-mt-24 pt-14 pb-6" : "py-10"
      )}
    >
      {/* Header Section */}
      {embedded ? (
        <div className="mb-8 flex flex-col items-center text-center">
          {badgeText && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.22em] text-[#FDA4AF]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FF1E42]" />
              {badgeText}
            </span>
          )}
          <h2 className="text-chrome mt-3 font-display text-3xl font-bold uppercase tracking-[-0.02em] sm:text-4xl">
            {title}
          </h2>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-white/50 sm:text-base">
            {subtitle}
          </p>
        </div>
      ) : (
        <div className="mb-7 rounded-2xl border border-white/[0.08] bg-[#09090D]/90 p-6 sm:p-8">
          {badgeText && (
            <span className="inline-flex items-center rounded-full border border-[#E11D48]/35 bg-[#E11D48]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FDA4AF]">
              {badgeText}
            </span>
          )}
          <h1 className="text-chrome mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/55 sm:text-base">
            {subtitle}
          </p>
          {accentNote && <div className="mt-5">{accentNote}</div>}
        </div>
      )}

      {/* Wats-style Spring Sliding Category Pills Bar */}
      {categories.length > 0 && (
        <div
          role="tablist"
          aria-label={t("Lọc nhanh danh mục", "Quick category filter")}
          className="mb-6 flex items-center gap-1.5 overflow-x-auto pb-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {pillTabs.map((tab) => {
            const active = selectedCategory === tab.slug;
            return (
              <button
                key={tab.slug}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(tab.slug)}
                className="relative shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition-transform active:scale-95"
              >
                {active && (
                  <motion.span
                    layoutId={`vault-pill-${id || "main"}`}
                    transition={{
                      type: "spring",
                      stiffness: 460,
                      damping: 34,
                      mass: 0.85,
                    }}
                    className="studio-gloss absolute inset-0 rounded-full"
                  />
                )}
                <span
                  className={cn(
                    "relative z-10 transition-colors",
                    active
                      ? "font-bold text-[#09090b]"
                      : "text-white/60 hover:text-white"
                  )}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Five-Vault 2-Column Layout: Left Compact Sidebar + Right Dense Release Grid/List */}
      <div className="flex flex-col gap-6 lg:flex-row">
        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="sticky top-28 rounded-2xl border border-white/[0.08] bg-[#09090E]/92 p-4 backdrop-blur-md">
            <div className="mb-4 flex items-center justify-between border-b border-white/[0.07] pb-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#FF1E42]" />
                <h3 className="font-display text-xs font-bold uppercase tracking-[0.16em] text-white">
                  {t("Bộ Lọc Vault", "Vault Filters")}
                </h3>
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-[11px] font-semibold text-[#FDA4AF] hover:text-white"
                >
                  {t("Xóa", "Clear")}
                </button>
              )}
            </div>
            {sidebarContent}
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          {/* Five-Vault Top Bar: Count + View Mode Toggle + Sort */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#09090E]/92 px-4 py-2.5 backdrop-blur-md">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-white lg:hidden"
              >
                <Filter className="h-3.5 w-3.5 text-[#FF1E42]" />
                {t("Bộ lọc", "Filters")}
              </button>
              <p className="text-xs text-white/55">
                {t("Hiển thị", "Showing")}{" "}
                <span className="font-mono font-bold text-white">
                  {filtered.length}
                </span>{" "}
                {t("tài nguyên", "releases")}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {/* Grid / List Toggle */}
              <div
                role="group"
                aria-label={t("Kiểu hiển thị", "View mode")}
                className="inline-flex items-center rounded-xl border border-white/10 bg-black/80 p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  title={t("Dạng lưới Five-Vault", "Vault Grid")}
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-lg transition",
                    viewMode === "grid"
                      ? "bg-white/15 text-white"
                      : "text-white/45 hover:text-white"
                  )}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  title={t("Dạng danh sách chi tiết", "Compact List")}
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-lg transition",
                    viewMode === "list"
                      ? "bg-white/15 text-white"
                      : "text-white/45 hover:text-white"
                  )}
                >
                  <List className="h-3.5 w-3.5" />
                </button>
              </div>

              <select
                aria-label={t("Sắp xếp", "Sort releases")}
                value={sort}
                onChange={(e) => setSort(e.target.value as typeof sort)}
                className="h-8 rounded-xl border border-white/10 bg-black/85 px-3 text-xs font-medium text-white focus:border-[#E11D48] focus:outline-none"
              >
                <option value="newest">{t("Mới nhất", "Newest")}</option>
                <option value="popular">{t("Phổ biến nhất", "Most Popular")}</option>
                <option value="rating">{t("Đánh giá cao nhất", "Highest Rated")}</option>
                <option value="price_asc">{t("Giá: Thấp → Cao", "Price: Low → High")}</option>
                <option value="price_desc">{t("Giá: Cao → Thấp", "Price: High → Low")}</option>
              </select>
            </div>
          </div>

          {filtered.length > 0 ? (
            viewMode === "list" ? (
              <div className="space-y-3">
                {filtered.map((product, i) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    index={i}
                    variant="list"
                  />
                ))}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filtered.map((product, i) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    index={i}
                    variant="grid"
                  />
                ))}
              </div>
            )
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#09090E]/92 px-6 py-20 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
                <Search className="h-5 w-5 text-white/45" />
              </div>
              <h3 className="font-display text-lg font-semibold text-white">
                {products.length === 0
                  ? t("Chưa có sản phẩm nào được đăng", "No releases published yet")
                  : t(
                      "Không tìm thấy sản phẩm phù hợp",
                      "No matching releases found"
                    )}
              </h3>
              <p className="mt-1.5 max-w-md text-sm text-white/50">
                {products.length === 0
                  ? t(
                      "Đăng sản phẩm mới trong trang Admin hoặc bấm đồng bộ từ 7 phòng Gian Hàng Discord để hiển thị ngay tại đây.",
                      "Publish a new release in Admin Console or sync from the 7 Discord Storefront rooms to show it here."
                    )
                  : t(
                      "Thử mở rộng bộ lọc danh mục hoặc mức giá — hoặc liên hệ Discord ANGELOFBKM STUDIO để đặt làm riêng.",
                      "Try broadening your category or price filters — or open a Discord ticket for custom studio builds."
                    )}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="studio-btn-chrome mt-5 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t("Xóa Toàn Bộ Bộ Lọc", "Clear All Filters")}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            onClick={() => setMobileFiltersOpen(false)}
            className="flex-1 bg-black/75 backdrop-blur-xs"
          />
          <div className="h-full w-80 max-w-[85vw] overflow-y-auto border-l border-white/10 bg-[#09090E] p-5 shadow-2xl">
            <div className="mb-5 flex items-center justify-between border-b border-white/[0.08] pb-3">
              <span className="font-display text-sm font-bold text-white">
                {t("Bộ Lọc Vault", "Vault Filters")}
              </span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="text-white/55 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {sidebarContent}
          </div>
        </div>
      )}
    </section>
  );
}
