"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  Download,
  FileCode2,
  Heart,
  Layers,
  Loader2,
  MessageSquare,
  Play,
  ShieldCheck,
  ShoppingCart,
  Star,
  Ticket,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { ProductCard } from "@/components/marketplace/ProductCard";
import {
  formatDateLocalized,
  formatMoney as formatMoneyStatic,
  getMarketplaceLabelLocalized,
} from "@/lib/i18n";
import {
  extractYouTubeId,
  getYouTubeEmbedUrl,
  getYouTubeThumbnail,
} from "@/lib/media";
import { cn, getMarketplaceRoute } from "@/lib/utils";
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
  const {
    addToCart,
    toggleWishlist,
    isWishlisted,
    siteConfig,
    locale,
    currency,
    formatMoney,
    t,
  } = useStore();

  const gallery = useMemo(() => {
    const base =
      product.galleryUrls.length > 0
        ? product.galleryUrls
        : [product.thumbnailUrl];
    const unique = Array.from(new Set(base.filter(Boolean)));
    return unique.length > 0 ? unique : ["/branding/hero-banner.webp"];
  }, [product.galleryUrls, product.thumbnailUrl]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);
  const activeMedia = gallery[activeIdx] || gallery[0];
  const activeYtId = extractYouTubeId(activeMedia);
  const [activeTab, setActiveTab] = useState<
    "overview" | "install" | "reviews"
  >("overview");

  const [reviews, setReviews] = useState<ReviewDTO[]>(product.reviews ?? []);
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);

  const wishlisted = isWishlisted(product.id);

  const { displayRatingAvg, displayRatingCount } = useMemo(() => {
    if (reviews.length > product.ratingCount && reviews.length > 0) {
      const avg =
        reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
      return {
        displayRatingAvg: Number(avg.toFixed(1)),
        displayRatingCount: reviews.length,
      };
    }
    return {
      displayRatingAvg: product.ratingAvg,
      displayRatingCount: Math.max(product.ratingCount, reviews.length),
    };
  }, [reviews, product.ratingAvg, product.ratingCount]);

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
        setReviewError(
          data.error || t("Không thể gửi đánh giá lúc này.", "Unable to publish review.")
        );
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
      setReviewError(
        t("Lỗi kết nối mạng khi đăng đánh giá.", "Network error publishing review.")
      );
    } finally {
      setSubmittingReview(false);
    }
  }

  const alternateCurrency = currency === "VND" ? "USD" : "VND";
  const hasFreeDownloadLink = Boolean(
    (product.isFree || product.priceCents === 0) &&
      product.fileKey &&
      /^https?:\/\//i.test(product.fileKey.trim())
  );
  const freeDownloadHref = `/api/products/${encodeURIComponent(product.slug)}/download`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[#9295A5]"
      >
        <Link href="/" className="hover:text-white">
          {t("Trang Chủ", "Home")}
        </Link>
        <span>/</span>
        <Link
          href={getMarketplaceRoute(product.marketplace)}
          className="hover:text-white"
        >
          {getMarketplaceLabelLocalized(product.marketplace, locale)}
        </Link>
        <span>/</span>
        <span className="text-white">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E0C12]">
            <div className="relative aspect-[16/9] w-full bg-[#060609]">
              {activeYtId ? (
                playingVideoId === activeYtId ? (
                  <iframe
                    src={getYouTubeEmbedUrl(activeYtId, true)}
                    title={product.name}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full border-0"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setPlayingVideoId(activeYtId)}
                    className="group relative block h-full w-full"
                  >
                    <Image
                      src={getYouTubeThumbnail(activeYtId)}
                      alt={product.name}
                      fill
                      priority
                      sizes="(max-width: 1024px) 100vw, 66vw"
                      className="object-cover transition duration-500 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-black/35" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="flex h-16 w-20 items-center justify-center rounded-2xl bg-[#FF002B] text-white shadow-[0_0_40px_rgba(255,0,43,0.75)] transition group-hover:scale-110">
                        <Play className="ml-1 h-7 w-7 fill-white" />
                      </span>
                    </div>
                  </button>
                )
              ) : (
                <Image
                  src={activeMedia}
                  alt={product.name}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 66vw"
                  className="object-cover"
                />
              )}

              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setPlayingVideoId(null);
                      setActiveIdx(
                        (prev) => (prev - 1 + gallery.length) % gallery.length
                      );
                    }}
                    aria-label={t("Ảnh trước", "Previous")}
                    className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white backdrop-blur-md hover:border-[#E11D48] hover:bg-[#E11D48]/85"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPlayingVideoId(null);
                      setActiveIdx((prev) => (prev + 1) % gallery.length);
                    }}
                    aria-label={t("Ảnh tiếp", "Next")}
                    className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white backdrop-blur-md hover:border-[#E11D48] hover:bg-[#E11D48]/85"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}

              <div className="pointer-events-none absolute left-4 top-4 flex flex-wrap gap-2">
                <span className="rounded-lg bg-[#060609]/80 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-md">
                  {product.categoryName}
                </span>
                {product.isFree ? (
                  <span className="rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-bold text-black">
                    {t("MIỄN PHÍ", "FREE")}
                  </span>
                ) : product.discountPercent > 0 ? (
                  <span className="rounded-lg bg-[#E11D48] px-2.5 py-1 text-xs font-bold text-white">
                    {t(`GIẢM ${product.discountPercent}%`, `SAVE ${product.discountPercent}%`)}
                  </span>
                ) : null}
              </div>
            </div>

            {gallery.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto border-t border-white/[0.07] p-3">
                {gallery.map((img, i) => {
                  const yt = extractYouTubeId(img);
                  return (
                    <button
                      key={`${img}-${i}`}
                      type="button"
                      onClick={() => {
                        setPlayingVideoId(null);
                        setActiveIdx(i);
                      }}
                      className={cn(
                        "relative h-16 w-28 shrink-0 overflow-hidden rounded-xl border transition",
                        activeIdx === i
                          ? "border-[#E11D48] ring-2 ring-[#E11D48]/30"
                          : "border-white/10 opacity-70 hover:opacity-100"
                      )}
                    >
                      {yt ? (
                        <div className="relative flex h-full w-full items-center justify-center bg-[#141118]">
                          <Image
                            src={getYouTubeThumbnail(yt)}
                            alt="Video"
                            fill
                            sizes="112px"
                            className="object-cover opacity-55"
                          />
                          <Play className="relative h-5 w-5 fill-white text-white" />
                        </div>
                      ) : (
                        <Image
                          src={img}
                          alt={`${product.name} ${i + 1}`}
                          fill
                          sizes="112px"
                          className="object-cover"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-7 flex flex-wrap gap-2 border-b border-white/[0.08] pb-3">
            {(
              [
                { id: "overview", label: t("Mô Tả & Tính Năng", "Description & Features") },
                { id: "install", label: t("Yêu Cầu & Cài Đặt", "Requirements & Install") },
                { id: "reviews", label: `${t("Đánh Giá", "Reviews")} (${reviews.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm",
                  activeTab === tab.id
                    ? "bg-[#E11D48] text-white"
                    : "bg-[#0E0C12] text-[#9295A5] hover:text-white"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="mt-6 rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-6 sm:p-7">
            {activeTab === "overview" && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    {t("Giới Thiệu Sản Phẩm", "About This Release")}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#D6D8E4]">
                    {product.description}
                  </p>
                </div>

                {product.features.length > 0 && (
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      {t("Tính Năng Nổi Bật", "Key Features")}
                    </h3>
                    <ul className="mt-3 space-y-2.5">
                      {product.features.map((feat, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2.5 text-sm text-[#D6D8E4]"
                        >
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#E11D48]" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {product.tags.length > 0 && (
                  <div className="border-t border-white/[0.07] pt-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#9295A5]">
                      {t("Thẻ Từ Khóa", "Tags")}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {product.tags.map((tag) => (
                        <Link
                          key={tag}
                          href={`/store?search=${encodeURIComponent(tag)}`}
                          className="rounded-lg border border-white/10 bg-[#141118] px-2.5 py-1 text-xs text-[#B4B7C7] hover:border-[#E11D48]/50 hover:text-white"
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
                    {t(
                      "Yêu Cầu Hệ Thống & Tương Thích",
                      "System Requirements & Compatibility"
                    )}
                  </h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {[...product.frameworks, ...product.compatibility].map(
                      (c) => (
                        <span
                          key={c}
                          className="rounded-lg border border-[#E11D48]/30 bg-[#E11D48]/10 px-3 py-1 text-xs font-semibold text-[#FDA4AF]"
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
                          <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                          <span>{req}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {product.installSteps.length > 0 && (
                  <div className="border-t border-white/[0.07] pt-6">
                    <h3 className="font-display text-base font-bold text-white">
                      {t(
                        "Hướng Dẫn Cài Đặt & Bàn Giao",
                        "Installation & Fulfillment Instructions"
                      )}
                    </h3>
                    <ol className="mt-3 space-y-3">
                      {product.installSteps.map((step, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-3 text-sm text-[#D6D8E4]"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E11D48]/20 text-xs font-bold text-[#FDA4AF]">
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
                      {t("Đánh Giá Từ Khách Hàng", "Customer Reviews")}
                    </h2>
                    <p className="mt-1 text-xs text-[#9295A5]">
                      {t(
                        `Điểm trung bình ${displayRatingAvg.toFixed(1)} / 5.0 trên ${displayRatingCount} lượt đánh giá`,
                        `Average rating ${displayRatingAvg.toFixed(1)} / 5.0 across ${displayRatingCount} reviews`
                      )}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-white/[0.07] bg-[#141118] p-5">
                  <h3 className="font-display text-sm font-bold text-white">
                    {t("Viết Đánh Giá Của Bạn", "Write a Review")}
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
                            aria-label={`${n} stars`}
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
                        placeholder={t(
                          "Tiêu đề ngắn gọn về trải nghiệm của bạn...",
                          "Short review headline..."
                        )}
                        className="h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#E11D48] focus:outline-none"
                      />
                      <textarea
                        required
                        rows={3}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder={t(
                          "Chia sẻ cảm nhận về hiệu năng, cài đặt hoặc chất lượng hỗ trợ...",
                          "Share performance, installation experience, or support feedback..."
                        )}
                        className="w-full rounded-xl border border-white/10 bg-[#060609] p-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#E11D48] focus:outline-none"
                      />
                      {reviewError && (
                        <p className="text-xs text-red-400">{reviewError}</p>
                      )}
                      {reviewSuccess && (
                        <p className="text-xs text-emerald-400">
                          {t(
                            "Cảm ơn bạn! Đánh giá đã được đăng thành công.",
                            "Thank you! Review published successfully."
                          )}
                        </p>
                      )}
                      <button
                        type="submit"
                        disabled={submittingReview}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#E11D48] px-4 py-2 text-xs font-semibold text-white hover:bg-[#BE123C] disabled:opacity-60"
                      >
                        {submittingReview && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        {t("Gửi Đánh Giá", "Publish Review")}
                      </button>
                    </form>
                  ) : (
                    <p className="mt-2 text-xs text-[#9295A5]">
                      {t("Vui lòng ", "Please ")}
                      <Link
                        href="/auth/signin"
                        className="font-semibold text-[#FDA4AF] underline"
                      >
                        {t("đăng nhập", "sign in")}
                      </Link>
                      {t(" để viết đánh giá cho sản phẩm này.", " to publish a review.")}
                    </p>
                  )}
                </div>

                {reviews.length > 0 ? (
                  <div className="space-y-4">
                    {reviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="rounded-xl border border-white/[0.06] bg-[#141118] p-4"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-white">
                              {rev.authorName}
                            </span>
                            {rev.isVerifiedPurchase && (
                              <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                <BadgeCheck className="h-3 w-3" />
                                {t("Đã Mua Hàng", "Verified Purchase")}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-[#9295A5]">
                            {formatDateLocalized(rev.createdAt, locale)}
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
                    {t("Chưa có đánh giá nào cho sản phẩm này.", "No reviews yet for this release.")}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <aside className="lg:col-span-4">
          <div className="sticky top-28 space-y-5">
            <div className="rounded-2xl border border-white/[0.08] bg-[#0E0C12] p-6 shadow-xl">
              <div className="flex items-center justify-between text-xs text-[#9295A5]">
                <span className="inline-flex items-center gap-1 font-medium text-[#D6D8E4]">
                  {product.creatorName}
                  {product.creatorVerified && (
                    <BadgeCheck className="h-3.5 w-3.5 text-[#E11D48]" />
                  )}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-white">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {displayRatingAvg.toFixed(1)} ({displayRatingCount})
                </span>
              </div>

              <h1 className="mt-2.5 font-display text-2xl font-bold leading-snug text-white">
                {product.name}
              </h1>

              {/* Giá bán + quy đổi tiền tệ song song */}
              <div className="mt-4">
                <div className="flex flex-wrap items-baseline gap-3">
                  <span
                    className={cn(
                      "font-display text-3xl font-bold",
                      product.isFree ? "text-emerald-400" : "text-white"
                    )}
                  >
                    {formatMoney(product.priceCents, { isFree: product.isFree })}
                  </span>
                  {!product.isFree &&
                    product.compareAtCents &&
                    product.compareAtCents > product.priceCents && (
                      <span className="text-base text-[#9295A5] line-through">
                        {formatMoney(product.compareAtCents)}
                      </span>
                    )}
                </div>
                {!product.isFree && product.priceCents > 0 && (
                  <p className="mt-1 text-xs text-[#9295A5]">
                    ≈{" "}
                    {formatMoneyStatic(
                      product.priceCents,
                      alternateCurrency,
                      locale
                    )}{" "}
                    ({alternateCurrency})
                  </p>
                )}
              </div>

              <div className="mt-6 space-y-2.5">
                {hasFreeDownloadLink ? (
                  <div className="grid grid-cols-5 gap-2">
                    <a
                      href={freeDownloadHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="col-span-4 flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-extrabold text-black shadow-[0_0_26px_rgba(16,185,129,0.45)] transition hover:bg-emerald-400"
                    >
                      <Download className="h-4 w-4" />
                      {t("Tải Xuống Miễn Phí Ngay", "Download Free Now")}
                    </a>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product)}
                      aria-label={t("Lưu vào yêu thích", "Toggle wishlist")}
                      className={cn(
                        "col-span-1 flex items-center justify-center rounded-xl border transition",
                        wishlisted
                          ? "border-[#E11D48] bg-[#E11D48]/20 text-[#FDA4AF]"
                          : "border-white/10 bg-[#141118] text-[#9295A5] hover:text-white"
                      )}
                    >
                      <Heart
                        className={cn("h-4 w-4", wishlisted && "fill-[#E11D48]")}
                      />
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleBuyNow}
                      className="btn-crimson-glow flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold text-white transition"
                    >
                      {product.isFree
                        ? t("Nhận Miễn Phí Ngay", "Claim Free Release")
                        : t("Mua Ngay", "Purchase Now")}
                    </button>

                    <div className="grid grid-cols-5 gap-2">
                      <button
                        type="button"
                        onClick={() => addToCart(product, true)}
                        className="col-span-4 flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#141118] px-4 py-3 text-xs font-semibold text-white transition hover:border-[#E11D48]/60"
                      >
                        <ShoppingCart className="h-4 w-4 text-[#E11D48]" />
                        {t("Thêm Vào Giỏ Hàng", "Add to Cart")}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(product)}
                        aria-label={t("Lưu vào yêu thích", "Toggle wishlist")}
                        className={cn(
                          "col-span-1 flex items-center justify-center rounded-xl border transition",
                          wishlisted
                            ? "border-[#E11D48] bg-[#E11D48]/20 text-[#FDA4AF]"
                            : "border-white/10 bg-[#141118] text-[#9295A5] hover:text-white"
                        )}
                      >
                        <Heart
                          className={cn("h-4 w-4", wishlisted && "fill-[#E11D48]")}
                        />
                      </button>
                    </div>
                  </>
                )}

                {product.discordPurchaseUrl && (
                  <a
                    href={product.discordPurchaseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#5865F2]/40 bg-[#5865F2]/15 px-4 py-2.5 text-xs font-semibold text-[#C7D2FE] transition hover:bg-[#5865F2]/25"
                  >
                    <MessageSquare className="h-4 w-4" />
                    {t("Xem Bài Đăng Trên Discord", "View Post on Discord")}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                )}

                <a
                  href={
                    product.discordTicketUrl || siteConfig.discordTicketUrl
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#DC2626]/40 bg-[#DC2626]/12 px-4 py-3 text-xs font-semibold text-[#FECDD3] transition hover:bg-[#DC2626]/25"
                >
                  <Ticket className="h-4 w-4" />
                  {t(
                    "Mua Hàng / Báo Giá Qua Ticket Discord",
                    "Buy / Support via Discord Ticket"
                  )}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>

              <div className="mt-6 space-y-2.5 border-t border-white/[0.07] pt-5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[#9295A5]">
                    <FileCode2 className="h-3.5 w-3.5" />
                    {t("Phiên bản", "Version")}
                  </span>
                  <span className="font-semibold text-white">
                    {product.version}
                  </span>
                </div>
                {product.fileSizeLabel && (
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[#9295A5]">
                      <Download className="h-3.5 w-3.5" />
                      {t("Dung lượng gói", "Package Size")}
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
                      {t("Bàn giao", "Delivery")}
                    </span>
                    <span className="text-right font-semibold text-white">
                      {product.estimatedDelivery}
                    </span>
                  </div>
                )}
                <div className="flex items-start justify-between gap-4">
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[#9295A5]">
                    <Layers className="h-3.5 w-3.5" />
                    {t("Hỗ trợ", "Frameworks")}
                  </span>
                  <span className="text-right font-semibold text-[#FDA4AF]">
                    {product.frameworks.join(", ") || t("Đa nền tảng", "Universal")}
                  </span>
                </div>
              </div>

              {product.purchaseInstructions && (
                <div className="mt-5 rounded-xl border border-white/[0.07] bg-[#060609] p-3.5 text-[11px] leading-relaxed text-[#9295A5]">
                  <p className="mb-1 flex items-center gap-1.5 font-semibold text-white">
                    <MessageSquare className="h-3.5 w-3.5 text-[#E11D48]" />
                    {t("Lưu Ý Mua Hàng & Bàn Giao", "Purchase & Fulfillment Note")}
                  </p>
                  {product.purchaseInstructions}
                </div>
              )}

              {product.marketplace === "ROBLOX" && (
                <div className="mt-3 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] p-3 text-[11px] text-emerald-200">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {t(
                      "Cam Kết An Toàn Co-Op (Không Lấy Mật Khẩu)",
                      "Zero-Password Co-Op Safety"
                    )}
                  </p>
                  <p className="mt-1 text-emerald-100/80">
                    {t(
                      "Tuyệt đối không gửi mật khẩu hay cookie tài khoản. Mọi phiên cày thuê đều kéo trực tiếp trong phòng VIP riêng.",
                      "Never share passwords or cookies. All sessions run live in private VIP servers."
                    )}
                  </p>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-20">
          <h2 className="text-chrome font-display text-2xl font-bold">
            {t("Sản Phẩm Liên Quan", "Related Releases")}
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
