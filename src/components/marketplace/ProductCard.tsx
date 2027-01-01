"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Bookmark,
  Crown,
  Download,
  Eye,
  FolderOpen,
  Heart,
  Play,
  ShoppingCart,
  Star,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { isYouTubeUrl } from "@/lib/media";
import { cn } from "@/lib/utils";
import type { ProductDTO } from "@/types/marketplace";

interface ProductCardProps {
  product: ProductDTO;
  index?: number;
  variant?: "grid" | "list";
}

function formatShortDate(iso: string, locale: "vi" | "en"): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
      day: "numeric",
      month: "short",
    }).format(date);
  } catch {
    return "";
  }
}

export function ProductCard({
  product,
  index = 0,
  variant = "grid",
}: ProductCardProps) {
  const {
    addToCart,
    toggleWishlist,
    isWishlisted,
    formatMoney,
    locale,
    t,
    openProductModal,
  } = useStore();

  const saved = isWishlisted(product.id);
  const hasVideo = (product.galleryUrls || []).some((u) => isYouTubeUrl(u));
  const hasFreeDownloadLink = Boolean(
    (product.isFree || product.priceCents === 0) &&
      product.fileKey &&
      /^https?:\/\//i.test(product.fileKey.trim())
  );
  const freeDownloadHref = `/api/products/${encodeURIComponent(product.slug)}/download`;
  const activityCount = Math.max(
    product.downloadCount + product.salesCount,
    product.salesCount
  );
  const shortDate = formatShortDate(product.createdAt, locale);

  function handleOpenModal(e: React.MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    openProductModal(product);
  }

  /* ==================== FIVE-VAULT COMPACT LIST ROW ==================== */
  if (variant === "list") {
    return (
      <motion.article
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: false, amount: 0.08 }}
        transition={{
          duration: 0.35,
          delay: Math.min((index % 5) * 0.04, 0.16),
          ease: [0.22, 1, 0.36, 1],
        }}
        className="vault-card group flex flex-col gap-4 overflow-hidden rounded-2xl p-3 sm:flex-row sm:items-center"
      >
        <Link
          href={`/product/${product.slug}`}
          onClick={handleOpenModal}
          className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-black sm:w-52"
        >
          <Image
            src={product.thumbnailUrl}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 100vw, 208px"
            className="object-cover transition duration-500 group-hover:scale-[1.06]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
          <div className="pointer-events-none absolute left-2 top-2 flex gap-1">
            {product.isFree ? (
              <span className="rounded-md bg-emerald-500/95 px-1.5 py-0.5 text-[10px] font-bold text-black">
                {t("MIỄN PHÍ", "FREE")}
              </span>
            ) : product.discountPercent > 0 ? (
              <span className="rounded-md bg-[#E11D48] px-1.5 py-0.5 text-[10px] font-bold text-white">
                -{product.discountPercent}%
              </span>
            ) : null}
          </div>
          {hasVideo && (
            <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/80 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-md">
              <Play className="h-2.5 w-2.5 fill-[#FF1E42] text-[#FF1E42]" />
              Video
            </span>
          )}
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10.5px] font-semibold text-white/80">
              <FolderOpen className="h-3 w-3 text-[#FF1E42]" />
              {product.categoryName}
            </span>
            {product.frameworks.slice(0, 3).map((fw) => (
              <span
                key={fw}
                className="rounded-md border border-white/[0.07] bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white/55"
              >
                {fw}
              </span>
            ))}
            {product.isDiscordExclusive && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#E11D48]/18 px-2 py-0.5 text-[10px] font-bold text-[#FDA4AF]">
                <Crown className="h-2.5 w-2.5" />
                VIP Discord
              </span>
            )}
          </div>

          <Link
            href={`/product/${product.slug}`}
            onClick={handleOpenModal}
            className="mt-1.5 block truncate font-display text-base font-bold text-white transition group-hover:text-[#FDA4AF]"
          >
            {product.name}
          </Link>

          <p className="mt-1 line-clamp-1 text-xs text-white/50">
            {product.shortDescription}
          </p>

          <div className="mt-2.5 flex flex-wrap items-center gap-3.5 text-[11px] text-white/45">
            {shortDate && <span>{shortDate}</span>}
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Download className="h-3 w-3 text-white/40" />
              {activityCount}
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums text-white/75">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              {product.ratingAvg.toFixed(1)}
            </span>
            <span className="truncate text-white/45">{product.creatorName}</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/[0.07] pt-3 sm:flex-col sm:items-end sm:justify-center sm:border-t-0 sm:pt-0">
          <div className="text-left sm:text-right">
            <span
              className={cn(
                "whitespace-nowrap font-display text-base font-bold",
                product.isFree ? "text-emerald-400" : "text-white"
              )}
            >
              {formatMoney(product.priceCents, { isFree: product.isFree })}
            </span>
            {!product.isFree &&
              product.compareAtCents &&
              product.compareAtCents > product.priceCents && (
                <p className="text-[11px] text-white/40 line-through">
                  {formatMoney(product.compareAtCents)}
                </p>
              )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => toggleWishlist(product)}
              aria-label={saved ? t("Bỏ lưu", "Unsave") : t("Lưu lại", "Save")}
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-xl border transition",
                saved
                  ? "border-[#E11D48] bg-[#E11D48]/20 text-[#FDA4AF]"
                  : "border-white/10 bg-white/[0.04] text-white/55 hover:border-white/25 hover:text-white"
              )}
            >
              <Bookmark className={cn("h-3.5 w-3.5", saved && "fill-[#FF1E42] text-[#FF1E42]")} />
            </button>
            {hasFreeDownloadLink ? (
              <a
                href={freeDownloadHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-500 px-3 text-xs font-extrabold text-black transition hover:bg-emerald-400"
              >
                <Download className="h-3.5 w-3.5" />
                {t("Tải Free", "Download")}
              </a>
            ) : (
              <button
                type="button"
                onClick={() => addToCart(product, true)}
                className="studio-btn-chrome inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-bold"
              >
                <ShoppingCart className="h-3.5 w-3.5" />
                {t("Thêm", "Add")}
              </button>
            )}
          </div>
        </div>
      </motion.article>
    );
  }

  /* ==================== FIVE-VAULT SIGNATURE RELEASE CARD (GRID) ==================== */
  return (
    <motion.article
      initial={{ opacity: 0, y: 22, scale: 0.97 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: false, amount: 0.08, margin: "0px 0px -24px 0px" }}
      transition={{
        duration: 0.38,
        delay: Math.min((index % 4) * 0.055, 0.2),
        ease: [0.22, 1, 0.36, 1],
      }}
      className="vault-card group relative flex flex-col overflow-hidden rounded-2xl will-change-transform"
    >
      {/* 16:9 Widescreen Preview */}
      <div className="relative aspect-video w-full overflow-hidden bg-black">
        <Link
          href={`/product/${product.slug}`}
          onClick={handleOpenModal}
          className="block h-full w-full"
        >
          <Image
            src={product.thumbnailUrl}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition duration-500 group-hover:scale-[1.06]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0B10] via-transparent to-black/30" />

          {/* Hover Cinema Preview Pill */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 backdrop-blur-[1px] transition duration-300 group-hover:opacity-100">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/85 px-3.5 py-1.5 text-xs font-bold text-white shadow-[0_0_26px_rgba(225,29,72,0.5)] backdrop-blur-md">
              {hasVideo ? (
                <Play className="h-3.5 w-3.5 fill-[#FF1E42] text-[#FF1E42]" />
              ) : (
                <Eye className="h-3.5 w-3.5 text-[#FF1E42]" />
              )}
              {hasVideo
                ? t("Xem Demo & Chi Tiết", "Watch Demo & Preview")
                : t("Xem Nhanh", "Quick Preview")}
            </span>
          </div>
        </Link>

        {/* Top-left Status & Discount Badges */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          {product.isFree ? (
            <span className="rounded-md bg-emerald-400/95 px-2 py-0.5 text-[10.5px] font-extrabold tracking-wide text-black shadow">
              {t("MIỄN PHÍ", "FREE")}
            </span>
          ) : product.discountPercent > 0 ? (
            <span className="rounded-md bg-[#E11D48] px-2 py-0.5 text-[10.5px] font-extrabold tracking-wide text-white shadow">
              -{product.discountPercent}%
            </span>
          ) : null}

          {product.isDiscordExclusive && (
            <span className="inline-flex items-center gap-1 rounded-md border border-[#E11D48]/40 bg-black/80 px-2 py-0.5 text-[10.5px] font-semibold text-[#FDA4AF] backdrop-blur-md">
              <Crown className="h-2.5 w-2.5 text-[#FF1E42]" />
              VIP
            </span>
          )}
        </div>

        {/* Top-right Video badge or Price badge */}
        <div className="pointer-events-none absolute right-2.5 top-2.5 flex items-center gap-1.5">
          {hasVideo && (
            <span className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-black/80 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-md">
              <Play className="h-2.5 w-2.5 fill-[#FF1E42] text-[#FF1E42]" />
              Demo
            </span>
          )}
        </div>

        {/* Bottom-right Price pill overlay for instant scanning */}
        <div className="pointer-events-none absolute bottom-2 right-2.5">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-display text-xs font-extrabold shadow-lg backdrop-blur-md",
              product.isFree
                ? "border-emerald-400/35 bg-black/85 text-emerald-300"
                : "border-white/15 bg-black/85 text-white"
            )}
          >
            {formatMoney(product.priceCents, { isFree: product.isFree })}
            {!product.isFree &&
              product.compareAtCents &&
              product.compareAtCents > product.priceCents && (
                <span className="text-[10px] font-medium text-white/45 line-through">
                  {formatMoney(product.compareAtCents)}
                </span>
              )}
          </span>
        </div>
      </div>

      {/* Five-Vault Clean Info Strip */}
      <div className="flex flex-1 flex-col px-3.5 pt-3 pb-3.5">
        {/* Title */}
        <Link
          href={`/product/${product.slug}`}
          onClick={handleOpenModal}
          className="truncate font-display text-[15px] font-bold leading-snug text-white transition group-hover:text-[#FDA4AF]"
          title={product.name}
        >
          {product.name}
        </Link>

        {/* Category pill + Compact framework badges (Five-Vault style) */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.09] bg-white/[0.04] px-2 py-0.5 text-[10.5px] font-medium text-white/75">
            <FolderOpen className="h-3 w-3 text-[#FF1E42]" />
            {product.categoryName}
          </span>
          {product.frameworks.slice(0, 2).map((fw) => (
            <span
              key={fw}
              className="rounded-md border border-white/[0.06] bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white/45"
            >
              {fw}
            </span>
          ))}
        </div>

        {/* Five-Vault Signature Bottom Metadata + Quick Actions */}
        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-2.5 text-[11px] text-white/45">
          <div className="flex min-w-0 items-center gap-2.5">
            {shortDate && <span className="shrink-0">{shortDate}</span>}
            <span
              className="inline-flex shrink-0 items-center gap-1 tabular-nums"
              title={t("Lượt tải / mua", "Downloads & orders")}
            >
              <Download className="h-3 w-3 text-white/40" />
              {activityCount}
            </span>
            <span className="inline-flex shrink-0 items-center gap-0.5 tabular-nums text-white/70">
              <Heart className="h-3 w-3 fill-[#FF1E42] text-[#FF1E42]" />
              {Math.max(product.ratingCount, 1)}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => toggleWishlist(product)}
              aria-label={
                saved
                  ? t(`Bỏ lưu ${product.name}`, `Unsave ${product.name}`)
                  : t(`Lưu ${product.name}`, `Save ${product.name}`)
              }
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-lg border transition",
                saved
                  ? "border-[#E11D48]/70 bg-[#E11D48]/20 text-[#FDA4AF]"
                  : "border-transparent bg-transparent text-white/45 hover:border-white/15 hover:bg-white/[0.05] hover:text-white"
              )}
            >
              <Bookmark
                className={cn(
                  "h-3.5 w-3.5",
                  saved && "fill-[#FF1E42] text-[#FF1E42]"
                )}
              />
            </button>
            {hasFreeDownloadLink ? (
              <a
                href={freeDownloadHref}
                target="_blank"
                rel="noopener noreferrer"
                title={t("Tải xuống miễn phí", "Download free")}
                className="inline-flex h-7 items-center gap-1 rounded-lg bg-emerald-500/90 px-2.5 text-[11px] font-extrabold text-black transition hover:bg-emerald-400"
              >
                <Download className="h-3 w-3" />
                <span>{t("Tải", "Free")}</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => addToCart(product, true)}
                title={t("Thêm vào giỏ hàng", "Add to cart")}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/12 bg-white/[0.05] px-2 text-[11px] font-bold text-white/90 transition hover:border-[#E11D48]/60 hover:bg-[#E11D48] hover:text-white"
              >
                <ShoppingCart className="h-3 w-3" />
                <span className="hidden sm:inline">{t("Mua", "Buy")}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </motion.article>
  );
}
