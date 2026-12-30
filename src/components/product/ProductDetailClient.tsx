"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  FileCode2,
  Heart,
  Layers,
  Loader2,
  MessageSquare,
  ShieldCheck,
  ShoppingCart,
  Star,
  Ticket,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { ProductCard } from "@/components/marketplace/ProductCard";
import {
  cn,
  formatDate,
  formatPrice,
  getMarketplaceLabel,
  getMarketplaceRoute,
} from "@/lib/utils";
import type { ProductDTO, ReviewDTO } from "@/types/marketplace";

interface ProductDetailClientProps {
  product: ProductDTO;
  related: ProductDTO[];
}

export function ProductDetailClient({
  product,
  related,
}: ProductDetailClientProps) {
  const router = useRouter();
  const { data: session } = useSession();
  const { addToCart, toggleWishlist, isWishlisted, siteConfig } = useStore();

  const gallery =
    product.galleryUrls.length > 0
      ? product.galleryUrls
      : [product.thumbnailUrl];
  const [activeImage, setActiveImage] = useState(gallery[0]);
  const [activeTab, setActiveTab] = useState<
    "overview" | "install" | "reviews"
  >("overview");

  // Review submission state
  const [reviews, setReviews] = useState<ReviewDTO[]>(product.reviews ?? []);
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);

  const wishlisted = isWishlisted(product.id);

  function handleBuyNow() {
    addToCart(product, false);
    router.push("/checkout");
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingReview(true);
    setReviewError(null);
    setReviewSuccess(false);

    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          rating,
          title: reviewTitle,
          comment: reviewComment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReviewError(data.error || "Unable to submit review.");
      } else {
        setReviews((prev) => [
          {
            id: data.review.id,
            productId: data.review.productId,
            authorName: data.review.authorName,
            rating: data.review.rating,
            title: data.review.title,
            comment: data.review.comment,
            isVerifiedPurchase: data.review.isVerifiedPurchase,
            createdAt: data.review.createdAt,
          },
          ...prev,
        ]);
        setReviewTitle("");
        setReviewComment("");
        setReviewSuccess(true);
      }
    } catch {
      setReviewError("Network error while publishing review.");
    } finally {
      setSubmittingReview(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[#9295A5]"
      >
        <Link href="/" className="hover:text-white">
          Home
        </Link>
        <span>/</span>
        <Link
          href={getMarketplaceRoute(product.marketplace)}
          className="hover:text-white"
        >
          {getMarketplaceLabel(product.marketplace)}
        </Link>
        <span>/</span>
        <span className="text-white">{product.name}</span>
      </nav>

      {/* Main Split Grid (FiveVault Gallery Left + Sticky Purchase Box Right) */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left Column: Gallery + Tabs */}
        <div className="lg:col-span-8">
          {/* Primary Image Showcase */}
          <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#11131B]">
            <div className="relative aspect-[16/9] w-full bg-[#08090D]">
              <Image
                src={activeImage}
                alt={product.name}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 66vw"
                className="object-cover"
              />
              <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                <span className="rounded-lg bg-[#08090D]/80 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-md">
                  {product.categoryName}
                </span>
                {product.isFree ? (
                  <span className="rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-bold text-black">
                    FREE
                  </span>
                ) : product.discountPercent > 0 ? (
                  <span className="rounded-lg bg-[#8B5CF6] px-2.5 py-1 text-xs font-bold text-white">
                    SAVE {product.discountPercent}%
                  </span>
                ) : null}
              </div>
            </div>

            {/* Thumbnail Selector */}
            {gallery.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto border-t border-white/[0.07] p-3">
                {gallery.map((img, i) => (
                  <button
                    key={`${img}-${i}`}
                    type="button"
                    onClick={() => setActiveImage(img)}
                    className={cn(
                      "relative h-16 w-28 shrink-0 overflow-hidden rounded-xl border transition",
                      activeImage === img
                        ? "border-[#8B5CF6] ring-2 ring-[#8B5CF6]/30"
                        : "border-white/10 opacity-70 hover:opacity-100"
                    )}
                  >
                    <Image
                      src={img}
                      alt={`${product.name} preview ${i + 1}`}
                      fill
                      sizes="112px"
                      className="object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Detail Navigation Tabs */}
          <div className="mt-7 flex gap-2 border-b border-white/[0.08] pb-3">
            {(
              [
                { id: "overview", label: "Description & Features" },
                { id: "install", label: "Requirements & Installation" },
                { id: "reviews", label: `Reviews (${reviews.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm",
                  activeTab === tab.id
                    ? "bg-[#8B5CF6] text-white"
                    : "bg-[#11131B] text-[#9295A5] hover:text-white"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab Panel Content */}
          <div className="mt-6 rounded-2xl border border-white/[0.07] bg-[#11131B] p-6 sm:p-7">
            {activeTab === "overview" && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    About This Release
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#D6D8E4]">
                    {product.description}
                  </p>
                </div>

                {product.features.length > 0 && (
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      Key Features
                    </h3>
                    <ul className="mt-3 space-y-2.5">
                      {product.features.map((feat, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2.5 text-sm text-[#D6D8E4]"
                        >
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#8B5CF6]" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Tags */}
                {product.tags.length > 0 && (
                  <div className="border-t border-white/[0.07] pt-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#9295A5]">
                      Tags
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {product.tags.map((tag) => (
                        <Link
                          key={tag}
                          href={`/store?search=${encodeURIComponent(tag)}`}
                          className="rounded-lg border border-white/10 bg-[#171923] px-2.5 py-1 text-xs text-[#B4B7C7] hover:border-[#8B5CF6]/50 hover:text-white"
                        >
                          #{tag}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === "install" && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    System Requirements &amp; Compatibility
                  </h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {[...product.frameworks, ...product.compatibility].map(
                      (c) => (
                        <span
                          key={c}
                          className="rounded-lg border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-3 py-1 text-xs font-semibold text-[#C4B5FD]"
                        >
                          {c}
                        </span>
                      )
                    )}
                  </div>
                  {product.requirements.length > 0 && (
                    <ul className="mt-4 space-y-2 text-sm text-[#D6D8E4]">
                      {product.requirements.map((req, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-[#6366F1]" />
                          <span>{req}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {product.installSteps.length > 0 && (
                  <div className="border-t border-white/[0.07] pt-6">
                    <h3 className="font-display text-base font-bold text-white">
                      Installation &amp; Fulfillment Instructions
                    </h3>
                    <ol className="mt-3 space-y-3">
                      {product.installSteps.map((step, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-3 text-sm text-[#D6D8E4]"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#8B5CF6]/20 text-xs font-bold text-[#C4B5FD]">
                            {idx + 1}
                          </span>
                          <span className="pt-0.5">{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            )}

            {activeTab === "reviews" && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.07] pb-5">
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">
                      Customer Reviews
                    </h2>
                    <p className="mt-1 text-xs text-[#9295A5]">
                      Average rating {product.ratingAvg.toFixed(1)} / 5.0 across{" "}
                      {Math.max(product.ratingCount, reviews.length)} reviews
                    </p>
                  </div>
                </div>

                {/* Write a review */}
                <div className="rounded-2xl border border-white/[0.07] bg-[#171923] p-5">
                  <h3 className="font-display text-sm font-bold text-white">
                    Write a Review
                  </h3>
                  {session?.user ? (
                    <form
                      onSubmit={handleReviewSubmit}
                      className="mt-3 space-y-3"
                    >
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setRating(n)}
                            aria-label={`Rate ${n} stars`}
                            className="p-0.5"
                          >
                            <Star
                              className={cn(
                                "h-5 w-5",
                                n <= rating
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-white/20"
                              )}
                            />
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        required
                        value={reviewTitle}
                        onChange={(e) => setReviewTitle(e.target.value)}
                        placeholder="Short review headline..."
                        className="h-10 w-full rounded-xl border border-white/10 bg-[#08090D] px-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#8B5CF6] focus:outline-none"
                      />
                      <textarea
                        required
                        rows={3}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Share performance, installation experience, or support feedback..."
                        className="w-full rounded-xl border border-white/10 bg-[#08090D] p-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#8B5CF6] focus:outline-none"
                      />
                      {reviewError && (
                        <p className="text-xs text-red-400">{reviewError}</p>
                      )}
                      {reviewSuccess && (
                        <p className="text-xs text-emerald-400">
                          Review published successfully!
                        </p>
                      )}
                      <button
                        type="submit"
                        disabled={submittingReview}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C3AED] disabled:opacity-60"
                      >
                        {submittingReview && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        Publish Review
                      </button>
                    </form>
                  ) : (
                    <p className="mt-2 text-xs text-[#9295A5]">
                      <Link
                        href="/auth/signin"
                        className="font-semibold text-[#C4B5FD] underline"
                      >
                        Sign in
                      </Link>{" "}
                      to publish a review for this release.
                    </p>
                  )}
                </div>

                {/* Review List */}
                {reviews.length > 0 ? (
                  <div className="space-y-4">
                    {reviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="rounded-xl border border-white/[0.06] bg-[#171923] p-4"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-white">
                              {rev.authorName}
                            </span>
                            {rev.isVerifiedPurchase && (
                              <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                <BadgeCheck className="h-3 w-3" />
                                Verified Purchase
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-[#9295A5]">
                            {formatDate(rev.createdAt)}
                          </span>
                        </div>
                        <div className="mt-1.5 flex gap-0.5">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`h-3.5 w-3.5 ${
                                i < rev.rating
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-white/15"
                              }`}
                            />
                          ))}
                        </div>
                        {rev.title && (
                          <p className="mt-2 text-sm font-semibold text-white">
                            {rev.title}
                          </p>
                        )}
                        <p className="mt-1 text-xs leading-relaxed text-[#B4B7C7]">
                          {rev.comment}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[#9295A5]">
                    No reviews yet for this release.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Sticky Purchase & Specs Card */}
        <aside className="lg:col-span-4">
          <div className="sticky top-24 space-y-5">
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131B] p-6 shadow-xl">
              <div className="flex items-center justify-between text-xs text-[#9295A5]">
                <span className="inline-flex items-center gap-1 font-medium text-[#D6D8E4]">
                  {product.creatorName}
                  {product.creatorVerified && (
                    <BadgeCheck className="h-3.5 w-3.5 text-[#8B5CF6]" />
                  )}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-white">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {product.ratingAvg.toFixed(1)} ({product.ratingCount})
                </span>
              </div>

              <h1 className="mt-2.5 font-display text-2xl font-bold leading-snug text-white">
                {product.name}
              </h1>

              {/* Price Row */}
              <div className="mt-4 flex items-baseline gap-3">
                <span
                  className={cn(
                    "font-display text-3xl font-bold",
                    product.isFree ? "text-emerald-400" : "text-white"
                  )}
                >
                  {formatPrice(product.priceCents, product.isFree)}
                </span>
                {!product.isFree &&
                  product.compareAtCents &&
                  product.compareAtCents > product.priceCents && (
                    <span className="text-base text-[#9295A5] line-through">
                      {formatPrice(product.compareAtCents)}
                    </span>
                  )}
              </div>

              {/* Purchase Buttons */}
              <div className="mt-6 space-y-2.5">
                <button
                  type="button"
                  onClick={handleBuyNow}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#8B5CF6] px-5 py-3.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.3)] transition hover:bg-[#7C3AED]"
                >
                  {product.isFree ? "Claim Free Release" : "Purchase Now"}
                </button>

                <div className="grid grid-cols-5 gap-2">
                  <button
                    type="button"
                    onClick={() => addToCart(product, true)}
                    className="col-span-4 flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#171923] px-4 py-3 text-xs font-semibold text-white transition hover:border-[#8B5CF6]/60"
                  >
                    <ShoppingCart className="h-4 w-4 text-[#8B5CF6]" />
                    Add to Cart
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(product)}
                    aria-label="Toggle wishlist"
                    className={cn(
                      "col-span-1 flex items-center justify-center rounded-xl border transition",
                      wishlisted
                        ? "border-[#8B5CF6] bg-[#8B5CF6]/20 text-[#C4B5FD]"
                        : "border-white/10 bg-[#171923] text-[#9295A5] hover:text-white"
                    )}
                  >
                    <Heart
                      className={cn("h-4 w-4", wishlisted && "fill-[#8B5CF6]")}
                    />
                  </button>
                </div>

                {/* Discord Ticket Purchase Button */}
                <a
                  href={
                    product.discordTicketUrl || siteConfig.discordTicketUrl
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#6366F1]/40 bg-[#6366F1]/12 px-4 py-3 text-xs font-semibold text-[#C7D2FE] transition hover:bg-[#6366F1]/25"
                >
                  <Ticket className="h-4 w-4" />
                  Purchase / Support via Discord Ticket
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>

              {/* Technical Spec Grid */}
              <div className="mt-6 space-y-2.5 border-t border-white/[0.07] pt-5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[#9295A5]">
                    <FileCode2 className="h-3.5 w-3.5" />
                    Version
                  </span>
                  <span className="font-semibold text-white">
                    {product.version}
                  </span>
                </div>
                {product.fileSizeLabel && (
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[#9295A5]">
                      <Download className="h-3.5 w-3.5" />
                      Package Size
                    </span>
                    <span className="font-semibold text-white">
                      {product.fileSizeLabel}
                    </span>
                  </div>
                )}
                {product.estimatedDelivery && (
                  <div className="flex items-center justify-between gap-4">
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-[#9295A5]">
                      <Clock className="h-3.5 w-3.5" />
                      Delivery
                    </span>
                    <span className="text-right font-semibold text-white">
                      {product.estimatedDelivery}
                    </span>
                  </div>
                )}
                <div className="flex items-start justify-between gap-4">
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[#9295A5]">
                    <Layers className="h-3.5 w-3.5" />
                    Frameworks
                  </span>
                  <span className="text-right font-semibold text-[#C4B5FD]">
                    {product.frameworks.join(", ") || "Universal"}
                  </span>
                </div>
              </div>

              {/* Purchase Instructions */}
              {product.purchaseInstructions && (
                <div className="mt-5 rounded-xl border border-white/[0.07] bg-[#08090D] p-3.5 text-[11px] leading-relaxed text-[#9295A5]">
                  <p className="mb-1 flex items-center gap-1.5 font-semibold text-white">
                    <MessageSquare className="h-3.5 w-3.5 text-[#8B5CF6]" />
                    Purchase &amp; Fulfillment Note
                  </p>
                  {product.purchaseInstructions}
                </div>
              )}

              {product.marketplace === "ROBLOX" && (
                <div className="mt-3 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] p-3 text-[11px] text-emerald-200">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Zero-Password Co-Op Safety
                  </p>
                  <p className="mt-1 text-emerald-100/80">
                    Never share Roblox passwords or cookies. All sessions run
                    live in our VIP private servers.
                  </p>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-20">
          <h2 className="font-display text-2xl font-bold text-white">
            Related Releases
          </h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
