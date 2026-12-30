"use client";

import React, { useMemo, useState } from "react";
import {
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { cn } from "@/lib/utils";
import type { CategoryDTO, ProductDTO } from "@/types/marketplace";

interface MarketplaceExplorerProps {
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
}

export function MarketplaceExplorer({
  title,
  subtitle,
  badgeText,
  products,
  categories,
  frameworkOptions = [],
  frameworkLabel = "Framework / Compatibility",
  initialSearch = "",
  initialCategory = "all",
  accentNote,
}: MarketplaceExplorerProps) {
  const [search, setSearch] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedFramework, setSelectedFramework] = useState("all");
  const [pricing, setPricing] = useState<"all" | "paid" | "free">("all");
  const [minRating, setMinRating] = useState<number>(0);
  const [maxPriceDollars, setMaxPriceDollars] = useState<number>(300);
  const [sort, setSort] = useState<
    "newest" | "popular" | "rating" | "price_asc" | "price_desc"
  >("newest");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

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
          p.tags.some((t) => t.toLowerCase().includes(q)) ||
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
    <div className="space-y-6">
      {/* Search inside sidebar */}
      <div>
        <label className="text-xs font-semibold uppercase tracking-wider text-[#9295A5]">
          Search Catalog
        </label>
        <div className="relative mt-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9295A5]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by title, tag..."
            className="h-10 w-full rounded-xl border border-white/10 bg-[#08090D] pl-9 pr-3 text-xs text-white placeholder-[#9295A5] focus:border-[#8B5CF6] focus:outline-none"
          />
        </div>
      </div>

      {/* Categories */}
      {categories.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#9295A5]">
            Categories
          </p>
          <div className="mt-2.5 space-y-1">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={cn(
                "flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition",
                selectedCategory === "all"
                  ? "bg-[#8B5CF6]/20 text-white ring-1 ring-[#8B5CF6]/40"
                  : "text-[#9295A5] hover:bg-white/[0.04] hover:text-white"
              )}
            >
              <span>All Categories</span>
              <span className="text-[11px] opacity-75">{products.length}</span>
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
                      ? "bg-[#8B5CF6]/20 text-white ring-1 ring-[#8B5CF6]/40"
                      : "text-[#9295A5] hover:bg-white/[0.04] hover:text-white"
                  )}
                >
                  <span className="truncate">{cat.name}</span>
                  <span className="text-[11px] opacity-75">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Framework / Compatibility Filter */}
      {frameworkOptions.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#9295A5]">
            {frameworkLabel}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedFramework("all")}
              className={cn(
                "rounded-lg px-2.5 py-1.5 text-xs font-semibold transition",
                selectedFramework === "all"
                  ? "bg-[#8B5CF6] text-white"
                  : "border border-white/10 bg-[#08090D] text-[#9295A5] hover:text-white"
              )}
            >
              All
            </button>
            {frameworkOptions.map((fw) => (
              <button
                key={fw}
                type="button"
                onClick={() =>
                  setSelectedFramework(selectedFramework === fw ? "all" : fw)
                }
                className={cn(
                  "rounded-lg px-2.5 py-1.5 text-xs font-semibold transition",
                  selectedFramework === fw
                    ? "bg-[#8B5CF6] text-white"
                    : "border border-white/10 bg-[#08090D] text-[#9295A5] hover:border-[#8B5CF6]/50 hover:text-white"
                )}
              >
                {fw}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Free / Paid Toggle */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#9295A5]">
          Pricing
        </p>
        <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-xl bg-[#08090D] p-1">
          {(["all", "paid", "free"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setPricing(mode)}
              className={cn(
                "rounded-lg py-1.5 text-xs font-semibold capitalize transition",
                pricing === mode
                  ? "bg-[#8B5CF6] text-white"
                  : "text-[#9295A5] hover:text-white"
              )}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Price Ceiling */}
      <div>
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold uppercase tracking-wider text-[#9295A5]">
            Max Price
          </span>
          <span className="font-semibold text-white">
            {maxPriceDollars >= 300 ? "Any" : `$${maxPriceDollars}`}
          </span>
        </div>
        <input
          type="range"
          min={10}
          max={300}
          step={10}
          value={maxPriceDollars}
          onChange={(e) => setMaxPriceDollars(Number(e.target.value))}
          className="mt-2.5 w-full accent-[#8B5CF6]"
        />
      </div>

      {/* Minimum Rating */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#9295A5]">
          Minimum Rating
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[0, 4, 4.5, 4.8].map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => setMinRating(val)}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition",
                minRating === val
                  ? "bg-[#8B5CF6] text-white"
                  : "border border-white/10 bg-[#08090D] text-[#9295A5] hover:text-white"
              )}
            >
              {val === 0 ? (
                "Any"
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
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#171923] py-2.5 text-xs font-semibold text-[#D6D8E4] transition hover:border-[#8B5CF6]/50 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset All Filters
        </button>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header Banner */}
      <div className="mb-8 rounded-2xl border border-white/[0.08] bg-[#11131B] p-6 sm:p-8">
        {badgeText && (
          <span className="inline-flex items-center rounded-full border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#C4B5FD]">
            {badgeText}
          </span>
        )}
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#9295A5] sm:text-base">
          {subtitle}
        </p>
        {accentNote && <div className="mt-5">{accentNote}</div>}
      </div>

      {/* Main Split Layout (FiveVault Left Sidebar + Right Product Grid) */}
      <div className="flex flex-col gap-8 lg:flex-row">
        {/* Desktop Sidebar */}
        <aside className="hidden w-72 shrink-0 lg:block">
          <div className="sticky top-24 rounded-2xl border border-white/[0.07] bg-[#11131B] p-5">
            <div className="mb-5 flex items-center gap-2 border-b border-white/[0.07] pb-3">
              <SlidersHorizontal className="h-4 w-4 text-[#8B5CF6]" />
              <h2 className="font-display text-sm font-semibold text-white">
                Filters
              </h2>
            </div>
            {sidebarContent}
          </div>
        </aside>

        {/* Product Results Column */}
        <div className="min-w-0 flex-1">
          {/* Toolbar */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#11131B] px-4 py-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#171923] px-3 py-2 text-xs font-semibold text-white lg:hidden"
              >
                <Filter className="h-3.5 w-3.5 text-[#8B5CF6]" />
                Filters
              </button>
              <p className="text-xs text-[#9295A5]">
                Showing{" "}
                <span className="font-semibold text-white">
                  {filtered.length}
                </span>{" "}
                {filtered.length === 1 ? "release" : "releases"}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="catalog-sort"
                className="hidden text-xs text-[#9295A5] sm:inline"
              >
                Sort by:
              </label>
              <select
                id="catalog-sort"
                value={sort}
                onChange={(e) =>
                  setSort(e.target.value as typeof sort)
                }
                className="rounded-xl border border-white/10 bg-[#08090D] px-3 py-2 text-xs font-medium text-white focus:border-[#8B5CF6] focus:outline-none"
              >
                <option value="newest">Newest Releases</option>
                <option value="popular">Most Popular</option>
                <option value="rating">Highest Rated</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          {/* Product Grid */}
          {filtered.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((product, i) => (
                <ProductCard key={product.id} product={product} index={i} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.07] bg-[#11131B] px-6 py-20 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#171923] ring-1 ring-white/10">
                <Search className="h-5 w-5 text-[#9295A5]" />
              </div>
              <h3 className="font-display text-lg font-semibold text-white">
                No matching releases found
              </h3>
              <p className="mt-1.5 max-w-md text-sm text-[#9295A5]">
                Try broadening your framework, category, or price filter — or
                request a custom build through our studio services.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#8B5CF6] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#7C3AED]"
              >
                <RotateCcw className="h-4 w-4" />
                Clear All Filters
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            onClick={() => setMobileFiltersOpen(false)}
            className="flex-1 bg-black/70 backdrop-blur-xs"
          />
          <div className="h-full w-80 max-w-[85vw] overflow-y-auto border-l border-white/10 bg-[#11131B] p-5 shadow-2xl">
            <div className="mb-5 flex items-center justify-between border-b border-white/[0.07] pb-3">
              <span className="font-display text-sm font-semibold text-white">
                Filter Marketplace
              </span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="text-[#9295A5] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {sidebarContent}
          </div>
        </div>
      )}
    </div>
  );
}
