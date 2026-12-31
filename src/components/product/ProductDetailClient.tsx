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
  const [activeImage, setActiveImage] = useState(
    gallery[0] || product.thumbnailUrl || "/branding/hero-banner.webp"
  );
  const [activeTab, setActiveTab] = useState<
    "overview" | "install" | "reviews"
  >("overview");

  // Trạng thái gửi đánh giá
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
        setReviewError(data.error || "Không thể gửi đánh giá lúc này.");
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
      setReviewError("Lỗi kết nối mạng khi đăng đánh giá.");
    } finally {
      setSubmittingReview(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Đường dẫn Breadcrumb */}
      <nav
        aria-label="Đường dẫn"
        className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[#9295A5]"
      >
        <Link href="/" className="hover:text-white">
          Trang Chủ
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

      {/* Bố cục 2 cột: Ảnh & Chi tiết bên trái + Khung mua hàng bên phải */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Cột trái: Ảnh sản phẩm + Tabs */}
        <div className="lg:col-span-8">
          <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E0C12]">
            <div className="relative aspect-[16/9] w-full bg-[#060609]">
              <Image
                src={activeImage}
                alt={product.name}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 66vw"
                className="object-cover"
              />
              <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                <span className="rounded-lg bg-[#060609]/80 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-md">
                  {product.categoryName}
                </span>
                {product.isFree ? (
                  <span className="rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-bold text-black">
                    MIỄN PHÍ
                  </span>
                ) : product.discountPercent > 0 ? (
                  <span className="rounded-lg bg-[#E11D48] px-2.5 py-1 text-xs font-bold text-white">
                    GIẢM {product.discountPercent}%
                  </span>
                ) : null}
              </div>
            </div>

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
                        ? "border-[#E11D48] ring-2 ring-[#E11D48]/30"
                        : "border-white/10 opacity-70 hover:opacity-100"
                    )}
                  >
                    <Image
                      src={img}
                      alt={`${product.name} ảnh ${i + 1}`}
                      fill
                      sizes="112px"
                      className="object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Thanh chuyển Tab */}
          <div className="mt-7 flex flex-wrap gap-2 border-b border-white/[0.08] pb-3">
            {(
              [
                { id: "overview", label: "Mô Tả & Tính Năng" },
                { id: "install", label: "Yêu Cầu & Cài Đặt" },
                { id: "reviews", label: `Đánh Giá (${reviews.length})` },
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

          {/* Nội dung từng Tab */}
          <div className="mt-6 rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-6 sm:p-7">
            {activeTab === "overview" && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    Giới Thiệu Sản Phẩm
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#D6D8E4]">
                    {product.description}
                  </p>
                </div>

                {product.features.length > 0 && (
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      Tính Năng Nổi Bật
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
                      Thẻ Từ Khóa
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
                    Yêu Cầu Hệ Thống &amp; Tương Thích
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
                      Hướng Dẫn Cài Đặt &amp; Bàn Giao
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
                      Đánh Giá Từ Khách Hàng
                    </h2>
                    <p className="mt-1 text-xs text-[#9295A5]">
                      Điểm trung bình {displayRatingAvg.toFixed(1)} / 5.0 trên{" "}
                      {displayRatingCount} lượt đánh giá
                    </p>
                  </div>
                </div>

                {/* Gửi đánh giá */}
                <div className="rounded-2xl border border-white/[0.07] bg-[#141118] p-5">
                  <h3 className="font-display text-sm font-bold text-white">
                    Viết Đánh Giá Của Bạn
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
                            aria-label={`Chấm ${n} sao`}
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
                        placeholder="Tiêu đề ngắn gọn về trải nghiệm của bạn..."
                        className="h-10 w-full rounded-xl border border-white/10 bg-[#060609] px-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#E11D48] focus:outline-none"
                      />
                      <textarea
                        required
                        rows={3}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Chia sẻ cảm nhận về hiệu năng, hướng dẫn cài đặt hoặc chất lượng hỗ trợ..."
                        className="w-full rounded-xl border border-white/10 bg-[#060609] p-3.5 text-sm text-white placeholder-[#9295A5] focus:border-[#E11D48] focus:outline-none"
                      />
                      {reviewError && (
                        <p className="text-xs text-red-400">{reviewError}</p>
                      )}
                      {reviewSuccess && (
                        <p className="text-xs text-emerald-400">
                          Cảm ơn bạn! Đánh giá đã được đăng thành công.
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
                        Gửi Đánh Giá
                      </button>
                    </form>
                  ) : (
                    <p className="mt-2 text-xs text-[#9295A5]">
                      Vui lòng{" "}
                      <Link
                        href="/auth/signin"
                        className="font-semibold text-[#FDA4AF] underline"
                      >
                        đăng nhập
                      </Link>{" "}
                      để viết đánh giá cho sản phẩm này.
                    </p>
                  )}
                </div>

                {/* Danh sách đánh giá */}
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
                                Đã Mua Hàng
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
                    Chưa có đánh giá nào cho sản phẩm này.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Cột phải: Thẻ đặt mua & Thông số kỹ thuật */}
        <aside className="lg:col-span-4">
          <div className="sticky top-24 space-y-5">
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

              {/* Hàng giá */}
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

              {/* Nút mua hàng */}
              <div className="mt-6 space-y-2.5">
                <button
                  type="button"
                  onClick={handleBuyNow}
                  className="btn-crimson-glow flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold text-white transition"
                >
                  {product.isFree ? "Nhận Miễn Phí Ngay" : "Mua Ngay"}
                </button>

                <div className="grid grid-cols-5 gap-2">
                  <button
                    type="button"
                    onClick={() => addToCart(product, true)}
                    className="col-span-4 flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#141118] px-4 py-3 text-xs font-semibold text-white transition hover:border-[#E11D48]/60"
                  >
                    <ShoppingCart className="h-4 w-4 text-[#E11D48]" />
                    Thêm Vào Giỏ Hàng
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(product)}
                    aria-label="Lưu vào yêu thích"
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

                {/* Mua / Báo giá qua Ticket Discord */}
                <a
                  href={
                    product.discordTicketUrl || siteConfig.discordTicketUrl
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#DC2626]/40 bg-[#DC2626]/12 px-4 py-3 text-xs font-semibold text-[#FECDD3] transition hover:bg-[#DC2626]/25"
                >
                  <Ticket className="h-4 w-4" />
                  Mua Hàng / Báo Giá Qua Ticket Discord
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>

              {/* Bảng thông số kỹ thuật */}
              <div className="mt-6 space-y-2.5 border-t border-white/[0.07] pt-5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[#9295A5]">
                    <FileCode2 className="h-3.5 w-3.5" />
                    Phiên bản
                  </span>
                  <span className="font-semibold text-white">
                    {product.version}
                  </span>
                </div>
                {product.fileSizeLabel && (
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[#9295A5]">
                      <Download className="h-3.5 w-3.5" />
                      Dung lượng gói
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
                      Bàn giao
                    </span>
                    <span className="text-right font-semibold text-white">
                      {product.estimatedDelivery}
                    </span>
                  </div>
                )}
                <div className="flex items-start justify-between gap-4">
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[#9295A5]">
                    <Layers className="h-3.5 w-3.5" />
                    Hỗ trợ
                  </span>
                  <span className="text-right font-semibold text-[#FDA4AF]">
                    {product.frameworks.join(", ") || "Đa nền tảng"}
                  </span>
                </div>
              </div>

              {/* Lưu ý mua hàng */}
              {product.purchaseInstructions && (
                <div className="mt-5 rounded-xl border border-white/[0.07] bg-[#060609] p-3.5 text-[11px] leading-relaxed text-[#9295A5]">
                  <p className="mb-1 flex items-center gap-1.5 font-semibold text-white">
                    <MessageSquare className="h-3.5 w-3.5 text-[#E11D48]" />
                    Lưu Ý Mua Hàng &amp; Bàn Giao
                  </p>
                  {product.purchaseInstructions}
                </div>
              )}

              {product.marketplace === "ROBLOX" && (
                <div className="mt-3 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] p-3 text-[11px] text-emerald-200">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Cam Kết An Toàn Co-Op (Không Lấy Mật Khẩu)
                  </p>
                  <p className="mt-1 text-emerald-100/80">
                    Tuyệt đối không gửi mật khẩu hay cookie tài khoản. Mọi phiên
                    cày thuê đều kéo trực tiếp trong phòng VIP riêng.
                  </p>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Sản phẩm liên quan */}
      {related.length > 0 && (
        <section className="mt-20">
          <h2 className="text-chrome font-display text-2xl font-bold">
            Sản Phẩm Liên Quan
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
