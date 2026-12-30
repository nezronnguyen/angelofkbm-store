"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  BadgeCheck,
  Crown,
  Heart,
  ShoppingCart,
  Star,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { cn, formatPrice } from "@/lib/utils";
import type { ProductDTO } from "@/types/marketplace";

interface ProductCardProps {
  product: ProductDTO;
  index?: number;
}

export function ProductCard({ product, index = 0 }: ProductCardProps) {
  const { addToCart, toggleWishlist, isWishlisted } = useStore();
  const wishlisted = isWishlisted(product.id);

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay: Math.min(index * 0.03, 0.24) }}
      className="vault-card group relative flex flex-col overflow-hidden rounded-2xl"
    >
      {/* Thumbnail Container (16:9 FiveVault showcase ratio) */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#11131B]">
        <Link href={`/product/${product.slug}`} className="block h-full w-full">
          <Image
            src={product.thumbnailUrl}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition duration-500 group-hover:scale-[1.04]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#171923] via-transparent to-black/25" />
        </Link>

        {/* Top-left Status & Discount Badges */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
          {product.isFree ? (
            <span className="rounded-lg bg-emerald-500/90 px-2 py-0.5 text-[11px] font-bold tracking-wide text-black shadow">
              FREE
            </span>
          ) : product.discountPercent > 0 ? (
            <span className="rounded-lg bg-[#8B5CF6] px-2 py-0.5 text-[11px] font-bold tracking-wide text-white shadow">
              -{product.discountPercent}%
            </span>
          ) : null}

          {product.isDiscordExclusive && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#6366F1]/90 px-2 py-0.5 text-[11px] font-semibold text-white shadow">
              <Crown className="h-3 w-3" />
              Discord
            </span>
          )}
        </div>

        {/* Top-right Wishlist Button */}
        <button
          type="button"
          onClick={() => toggleWishlist(product)}
          aria-label={
            wishlisted
              ? `Remove ${product.name} from wishlist`
              : `Save ${product.name} to wishlist`
          }
          className={cn(
            "absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-xl border backdrop-blur-md transition",
            wishlisted
              ? "border-[#8B5CF6] bg-[#8B5CF6]/25 text-white"
              : "border-white/15 bg-[#08090D]/70 text-[#D6D8E4] hover:border-[#8B5CF6]/60 hover:text-white"
          )}
        >
          <Heart className={cn("h-4 w-4", wishlisted && "fill-[#8B5CF6] text-[#8B5CF6]")} />
        </button>

        {/* Bottom-left Category Pill */}
        <div className="pointer-events-none absolute bottom-2.5 left-3">
          <span className="rounded-md border border-white/10 bg-[#08090D]/80 px-2 py-0.5 text-[11px] font-medium text-[#D6D8E4] backdrop-blur-sm">
            {product.categoryName}
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col p-4">
        {/* Creator & Rating Row */}
        <div className="flex items-center justify-between gap-2 text-xs text-[#9295A5]">
          <span className="inline-flex items-center gap-1 truncate">
            <span className="truncate">{product.creatorName}</span>
            {product.creatorVerified && (
              <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" />
            )}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-white">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {product.ratingAvg.toFixed(1)}
            <span className="text-[#9295A5]">({product.ratingCount})</span>
          </span>
        </div>

        {/* Title */}
        <Link
          href={`/product/${product.slug}`}
          className="mt-2 font-display text-[15px] font-semibold leading-snug text-white transition group-hover:text-[#C4B5FD] line-clamp-2"
        >
          {product.name}
        </Link>

        {/* Short Description */}
        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#9295A5]">
          {product.shortDescription}
        </p>

        {/* Framework / Tag Chips */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {product.frameworks.slice(0, 3).map((fw) => (
            <span
              key={fw}
              className="rounded-md border border-white/[0.07] bg-[#11131B] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#B4B7C7]"
            >
              {fw}
            </span>
          ))}
          {product.frameworks.length > 3 && (
            <span className="rounded-md bg-[#11131B] px-1.5 py-0.5 text-[10px] text-[#9295A5]">
              +{product.frameworks.length - 3}
            </span>
          )}
        </div>

        {/* Footer Price + Quick Action */}
        <div className="mt-auto flex items-center justify-between border-t border-white/[0.06] pt-3.5 mt-4">
          <div className="flex items-baseline gap-2">
            <span
              className={cn(
                "font-display text-lg font-bold",
                product.isFree ? "text-emerald-400" : "text-white"
              )}
            >
              {formatPrice(product.priceCents, product.isFree)}
            </span>
            {!product.isFree &&
              product.compareAtCents &&
              product.compareAtCents > product.priceCents && (
                <span className="text-xs text-[#9295A5] line-through">
                  {formatPrice(product.compareAtCents)}
                </span>
              )}
          </div>

          <button
            type="button"
            onClick={() => addToCart(product, true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#8B5CF6]/15 px-3 py-2 text-xs font-semibold text-[#C4B5FD] ring-1 ring-[#8B5CF6]/35 transition hover:bg-[#8B5CF6] hover:text-white"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
      </div>
    </motion.article>
  );
}
