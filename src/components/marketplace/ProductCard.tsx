"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  BadgeCheck,
  Crown,
  Eye,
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
}

export function ProductCard({ product, index = 0 }: ProductCardProps) {
  const {
    addToCart,
    toggleWishlist,
    isWishlisted,
    formatMoney,
    t,
    openProductModal,
  } = useStore();
  const wishlisted = isWishlisted(product.id);
  const hasVideo = (product.galleryUrls || []).some((u) => isYouTubeUrl(u));

  function handleOpenModal(e: React.MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    openProductModal(product);
  }

  return (
    <motion.article
      initial={{ opacity: 0, y: 24, scale: 0.965 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: false, amount: 0.08, margin: "0px 0px -24px 0px" }}
      transition={{
        duration: 0.42,
        delay: Math.min((index % 4) * 0.06, 0.22),
        ease: [0.22, 1, 0.36, 1],
      }}
      className="vault-card group relative flex flex-col overflow-hidden rounded-2xl will-change-transform"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0E0C12]">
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
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#141118] via-transparent to-black/25" />
          {/* Huy hiệu Xem nhanh / Video nổi khi rê chuột */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 backdrop-blur-[1px] transition duration-300 group-hover:opacity-100">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E11D48]/60 bg-[#0B0910]/85 px-3.5 py-1.5 text-xs font-bold text-white shadow-[0_0_24px_rgba(225,29,72,0.55)] backdrop-blur-md">
              {hasVideo ? (
                <Play className="h-3.5 w-3.5 fill-[#FF1E42] text-[#FF1E42]" />
              ) : (
                <Eye className="h-3.5 w-3.5 text-[#FF1E42]" />
              )}
              {hasVideo
                ? t("Xem Demo & Chi Tiết", "Watch Demo & Details")
                : t("Xem Nhanh", "Quick Preview")}
            </span>
          </div>
        </Link>

        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
          {product.isFree ? (
            <span className="rounded-lg bg-emerald-500/90 px-2 py-0.5 text-[11px] font-bold tracking-wide text-black shadow">
              {t("MIỄN PHÍ", "FREE")}
            </span>
          ) : product.discountPercent > 0 ? (
            <span className="rounded-lg bg-[#E11D48] px-2 py-0.5 text-[11px] font-bold tracking-wide text-white shadow">
              -{product.discountPercent}%
            </span>
          ) : null}

          {product.isDiscordExclusive && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#DC2626]/90 px-2 py-0.5 text-[11px] font-semibold text-white shadow">
              <Crown className="h-3 w-3" />
              VIP Discord
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => toggleWishlist(product)}
          aria-label={
            wishlisted
              ? t(`Bỏ lưu ${product.name}`, `Remove ${product.name} from wishlist`)
              : t(`Lưu ${product.name} vào yêu thích`, `Save ${product.name} to wishlist`)
          }
          className={cn(
            "absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-xl border backdrop-blur-md transition",
            wishlisted
              ? "border-[#E11D48] bg-[#E11D48]/25 text-white"
              : "border-white/15 bg-[#060609]/70 text-[#D6D8E4] hover:border-[#E11D48]/60 hover:text-white"
          )}
        >
          <Heart
            className={cn("h-4 w-4", wishlisted && "fill-[#E11D48] text-[#E11D48]")}
          />
        </button>

        <div className="pointer-events-none absolute bottom-2.5 left-3">
          <span className="rounded-md border border-white/10 bg-[#060609]/80 px-2 py-0.5 text-[11px] font-medium text-[#D6D8E4] backdrop-blur-sm">
            {product.categoryName}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-[#9295A5]">
          <span className="inline-flex items-center gap-1 truncate">
            <span className="truncate">{product.creatorName}</span>
            {product.creatorVerified && (
              <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#E11D48]" />
            )}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-white">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {product.ratingAvg.toFixed(1)}
            <span className="text-[#9295A5]">({product.ratingCount})</span>
          </span>
        </div>

        <Link
          href={`/product/${product.slug}`}
          onClick={handleOpenModal}
          className="mt-2 line-clamp-2 font-display text-[15px] font-semibold leading-snug text-white transition group-hover:text-[#FDA4AF]"
        >
          {product.name}
        </Link>

        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#9295A5]">
          {product.shortDescription}
        </p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {product.frameworks.slice(0, 3).map((fw) => (
            <span
              key={fw}
              className="rounded-md border border-white/[0.07] bg-[#0E0C12] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#B4B7C7]"
            >
              {fw}
            </span>
          ))}
          {product.frameworks.length > 3 && (
            <span className="rounded-md bg-[#0E0C12] px-1.5 py-0.5 text-[10px] text-[#9295A5]">
              +{product.frameworks.length - 3}
            </span>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3.5">
          <div className="flex min-w-0 flex-wrap items-baseline gap-1.5">
            <span
              className={cn(
                "whitespace-nowrap font-display text-base font-bold sm:text-lg",
                product.isFree ? "text-emerald-400" : "text-white"
              )}
            >
              {formatMoney(product.priceCents, { isFree: product.isFree })}
            </span>
            {!product.isFree &&
              product.compareAtCents &&
              product.compareAtCents > product.priceCents && (
                <span className="whitespace-nowrap text-xs text-[#9295A5] line-through">
                  {formatMoney(product.compareAtCents)}
                </span>
              )}
          </div>

          <button
            type="button"
            onClick={() => addToCart(product, true)}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#E11D48]/15 px-3 py-2 text-xs font-bold text-[#FDA4AF] ring-1 ring-[#E11D48]/40 transition duration-200 hover:bg-gradient-to-r hover:from-[#E11D48] hover:to-[#DC2626] hover:text-white hover:shadow-[0_0_20px_rgba(225,29,72,0.45)]"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            {t("Thêm", "Add")}
          </button>
        </div>
      </div>
    </motion.article>
  );
}
