"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Flag,
  FolderOpen,
  Loader2,
  Play,
  Send,
  ShoppingCart,
  Sparkles,
  Star,
  Ticket,
  X,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import {
  formatDateLocalized,
  formatMoney as formatMoneyStatic,
} from "@/lib/i18n";
import {
  extractYouTubeId,
  getYouTubeEmbedUrl,
  getYouTubeThumbnail,
} from "@/lib/media";
import { cn } from "@/lib/utils";
import type { ProductDTO, ReviewDTO } from "@/types/marketplace";

type ReactionKey = "like" | "love" | "wow" | "fire";

const REACTIONS: Array<{ key: ReactionKey; emoji: string; label: string }> = [
  { key: "like", emoji: "👍", label: "Like" },
  { key: "love", emoji: "❤️", label: "Love" },
  { key: "wow", emoji: "😮", label: "Wow" },
  { key: "fire", emoji: "🔥", label: "Fire" },
];

function getInitialReactions(productId: string): Record<ReactionKey, number> {
  // Deterministic subtle seed count derived from productId so counts never jump randomly
  let hash = 0;
  for (let i = 0; i < productId.length; i++) {
    hash = (hash * 31 + productId.charCodeAt(i)) % 997;
  }
  return {
    like: (hash % 5) + 1,
    love: ((hash >> 2) % 7) + 2,
    wow: (hash >> 4) % 3,
    fire: ((hash >> 3) % 6) + 1,
  };
}

export function ProductQuickViewModal() {
  const router = useRouter();
  const { data: session } = useSession();
  const {
    quickViewProduct,
    closeProductModal,
    addToCart,
    toggleWishlist,
    isWishlisted,
    siteConfig,
    locale,
    currency,
    formatMoney,
    notify,
    t,
  } = useStore();

  const [fullProduct, setFullProduct] = useState<ProductDTO | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);
  const [direction, setDirection] = useState(1);

  // Reactions state (persisted per product in localStorage)
  const [reactionCounts, setReactionCounts] = useState<
    Record<ReactionKey, number>
  >({ like: 0, love: 0, wow: 0, fire: 0 });
  const [myReaction, setMyReaction] = useState<ReactionKey | null>(null);
  const [burstKey, setBurstKey] = useState<ReactionKey | null>(null);

  // Comments / Reviews state
  const [reviews, setReviews] = useState<ReviewDTO[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [commentRating, setCommentRating] = useState(5);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  const product = fullProduct || quickViewProduct;

  const mediaSlides = useMemo(() => {
    if (!product) return [];
    const rawList =
      product.galleryUrls && product.galleryUrls.length > 0
        ? product.galleryUrls
        : [product.thumbnailUrl];
    const dedup = Array.from(new Set(rawList.filter(Boolean)));
    if (
      product.thumbnailUrl &&
      !dedup.includes(product.thumbnailUrl) &&
      dedup.every((u) => Boolean(extractYouTubeId(u)))
    ) {
      dedup.push(product.thumbnailUrl);
    }
    return dedup.map((url) => {
      const ytId = extractYouTubeId(url);
      if (ytId) {
        return {
          type: "youtube" as const,
          url,
          videoId: ytId,
          thumb: getYouTubeThumbnail(ytId),
        };
      }
      return {
        type: "image" as const,
        url,
        videoId: null,
        thumb: url,
      };
    });
  }, [product]);

  // Reset & hydrate live details/reviews whenever a new product opens
  useEffect(() => {
    if (!quickViewProduct) {
      setFullProduct(null);
      setPlayingVideoId(null);
      return;
    }

    setFullProduct(quickViewProduct);
    setActiveIndex(0);
    setPlayingVideoId(null);
    setCommentText("");
    setCommentError(null);
    setReviews(quickViewProduct.reviews ?? []);

    // Load reactions from localStorage
    const baseCounts = getInitialReactions(quickViewProduct.id);
    try {
      const saved = localStorage.getItem(
        `aobkm_react_${quickViewProduct.id}`
      );
      if (saved) {
        const parsed = JSON.parse(saved) as {
          mine?: ReactionKey | null;
          counts?: Record<ReactionKey, number>;
        };
        setMyReaction(parsed.mine ?? null);
        setReactionCounts(parsed.counts ?? baseCounts);
      } else {
        setMyReaction(null);
        setReactionCounts(baseCounts);
      }
    } catch {
      setMyReaction(null);
      setReactionCounts(baseCounts);
    }

    // Fetch live full product + latest reviews from DB
    let active = true;
    setLoadingReviews(true);
    fetch(`/api/products/${encodeURIComponent(quickViewProduct.slug)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.product) return;
        setFullProduct(data.product);
        setReviews(data.product.reviews ?? []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingReviews(false);
      });

    return () => {
      active = false;
    };
  }, [quickViewProduct]);

  // Lock body scroll & keyboard navigation (ESC / Left / Right)
  useEffect(() => {
    if (!quickViewProduct) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        closeProductModal();
      } else if (e.key === "ArrowRight" && mediaSlides.length > 1) {
        setDirection(1);
        setPlayingVideoId(null);
        setActiveIndex((prev) => (prev + 1) % mediaSlides.length);
      } else if (e.key === "ArrowLeft" && mediaSlides.length > 1) {
        setDirection(-1);
        setPlayingVideoId(null);
        setActiveIndex(
          (prev) => (prev - 1 + mediaSlides.length) % mediaSlides.length
        );
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [quickViewProduct, closeProductModal, mediaSlides.length]);

  function handleSelectSlide(idx: number) {
    setDirection(idx >= activeIndex ? 1 : -1);
    setPlayingVideoId(null);
    setActiveIndex(idx);
  }

  function handlePrev() {
    if (mediaSlides.length <= 1) return;
    setDirection(-1);
    setPlayingVideoId(null);
    setActiveIndex((prev) => (prev - 1 + mediaSlides.length) % mediaSlides.length);
  }

  function handleNext() {
    if (mediaSlides.length <= 1) return;
    setDirection(1);
    setPlayingVideoId(null);
    setActiveIndex((prev) => (prev + 1) % mediaSlides.length);
  }

  function handleReaction(key: ReactionKey) {
    if (!product) return;
    setReactionCounts((prev) => {
      const next = { ...prev };
      let nextMine: ReactionKey | null = key;
      if (myReaction === key) {
        next[key] = Math.max(0, next[key] - 1);
        nextMine = null;
      } else {
        if (myReaction) {
          next[myReaction] = Math.max(0, next[myReaction] - 1);
        }
        next[key] = next[key] + 1;
        setBurstKey(key);
        setTimeout(() => setBurstKey(null), 500);
      }
      setMyReaction(nextMine);
      try {
        localStorage.setItem(
          `aobkm_react_${product.id}`,
          JSON.stringify({ mine: nextMine, counts: next })
        );
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }

  function handleBuyNow() {
    if (!product) return;
    addToCart(product, false);
    closeProductModal();
    router.push("/checkout");
  }

  async function handleCommentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!product || !commentText.trim()) return;

    if (!session?.user) {
      closeProductModal();
      router.push(`/auth/signin?callbackUrl=/product/${product.slug}`);
      return;
    }

    if (commentText.trim().length < 8) {
      setCommentError(
        t("Bình luận cần tối thiểu 8 ký tự.", "Comment needs at least 8 characters.")
      );
      return;
    }

    setSubmittingComment(true);
    setCommentError(null);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          rating: commentRating,
          title: t("Đánh giá nhanh", "Quick Review"),
          comment: commentText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCommentError(
          data.error ||
            t("Không thể gửi bình luận lúc này.", "Unable to post comment.")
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
        setCommentText("");
        notify(t("Đã đăng bình luận thành công!", "Comment published!"));
      }
    } catch {
      setCommentError(
        t("Lỗi mạng khi gửi bình luận.", "Network error posting comment.")
      );
    } finally {
      setSubmittingComment(false);
    }
  }

  const currentSlide = mediaSlides[activeIndex] ?? mediaSlides[0];
  const totalReactions = Object.values(reactionCounts).reduce(
    (sum, n) => sum + n,
    0
  );
  const wishlisted = product ? isWishlisted(product.id) : false;
  const alternateCurrency = currency === "VND" ? "USD" : "VND";
  const hasFreeDownloadLink = Boolean(
    product &&
      (product.isFree || product.priceCents === 0) &&
      product.fileKey &&
      /^https?:\/\//i.test(product.fileKey.trim())
  );
  const freeDownloadHref = product
    ? `/api/products/${encodeURIComponent(product.slug)}/download`
    : "#";

  return (
    <AnimatePresence>
      {product && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={product.name}
          className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 lg:p-8"
        >
          {/* Phông nền tối điện ảnh kính mờ */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={closeProductModal}
            className="fixed inset-0 bg-[#030306]/82 backdrop-blur-md"
          />

          {/* Khung Modal Cinema 2 cột có viền phát sáng đỏ động */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 18 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="modal-crimson-rim relative z-10 flex max-h-[92vh] w-full max-w-[1160px] flex-col overflow-hidden rounded-3xl bg-[#0D0B12] shadow-[0_32px_100px_-15px_rgba(225,29,72,0.48)] lg:flex-row"
          >
            {/* ==================== CỘT TRÁI: MEDIA CAROUSEL + MÔ TẢ ==================== */}
            <div className="flex flex-1 flex-col overflow-y-auto bg-[#09080D] lg:max-h-[92vh]">
              {/* Khung hiển thị Media 16:9 */}
              <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden bg-[#050408]">
                <AnimatePresence mode="wait" custom={direction}>
                  {currentSlide && (
                    <motion.div
                      key={`${currentSlide.url}-${activeIndex}`}
                      custom={direction}
                      initial={{ opacity: 0, x: direction * 28, scale: 0.985 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, x: direction * -28, scale: 0.985 }}
                      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                      className="relative h-full w-full"
                    >
                      {currentSlide.type === "youtube" &&
                      currentSlide.videoId ? (
                        playingVideoId === currentSlide.videoId ? (
                          <iframe
                            src={getYouTubeEmbedUrl(currentSlide.videoId, true)}
                            title={product.name}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            className="h-full w-full border-0"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setPlayingVideoId(currentSlide.videoId)
                            }
                            className="group relative block h-full w-full"
                          >
                            <Image
                              src={currentSlide.thumb}
                              alt={product.name}
                              fill
                              sizes="(max-width: 1024px) 100vw, 760px"
                              className="object-cover transition duration-500 group-hover:scale-[1.03]"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/40" />
                            {/* Overlay tiêu đề video góc trên trái giống YouTube player */}
                            <div className="absolute left-4 top-4 flex items-center gap-2.5 text-left">
                              <div className="relative h-8 w-8 overflow-hidden rounded-full ring-1 ring-[#E11D48]/70">
                                <Image
                                  src="/branding/logo.png"
                                  alt="Studio"
                                  fill
                                  sizes="32px"
                                  className="object-cover"
                                />
                              </div>
                              <div>
                                <p className="line-clamp-1 text-sm font-bold text-white drop-shadow">
                                  {product.name}
                                </p>
                                <p className="text-[11px] text-white/75">
                                  {product.creatorName}
                                </p>
                              </div>
                            </div>
                            {/* Nút Play Đỏ rực giữa màn hình */}
                            <div className="absolute inset-0 flex items-center justify-center">
                              <span className="flex h-16 w-20 items-center justify-center rounded-2xl bg-[#FF002B] text-white shadow-[0_0_40px_rgba(255,0,43,0.75)] transition duration-200 group-hover:scale-110">
                                <Play className="ml-1 h-7 w-7 fill-white" />
                              </span>
                            </div>
                          </button>
                        )
                      ) : (
                        <>
                          <Image
                            src={currentSlide.url}
                            alt={product.name}
                            fill
                            priority
                            sizes="(max-width: 1024px) 100vw, 760px"
                            className="object-cover"
                          />
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09080D]/80 via-transparent to-black/35" />
                          {/* Header badge góc trên trái */}
                          <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2.5">
                            <div className="relative h-8 w-8 overflow-hidden rounded-full ring-1 ring-[#E11D48]/75 shadow-[0_0_16px_rgba(225,29,72,0.5)]">
                              <Image
                                src="/branding/logo.png"
                                alt="ANGELOFBKM STUDIO"
                                fill
                                sizes="32px"
                                className="object-cover"
                              />
                            </div>
                            <div className="rounded-xl bg-black/55 px-3 py-1 backdrop-blur-md">
                              <p className="line-clamp-1 text-xs font-bold text-white">
                                {product.name}
                              </p>
                              <p className="text-[10px] text-[#FDA4AF]">
                                {product.creatorName} • v{product.version}
                              </p>
                            </div>
                          </div>
                        </>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Mũi tên chuyển trái / phải */}
                {mediaSlides.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={handlePrev}
                      aria-label={t("Ảnh trước", "Previous media")}
                      className="absolute left-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white backdrop-blur-md transition hover:scale-105 hover:border-[#E11D48] hover:bg-[#E11D48]/85"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      aria-label={t("Ảnh tiếp theo", "Next media")}
                      className="absolute right-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white backdrop-blur-md transition hover:scale-105 hover:border-[#E11D48] hover:bg-[#E11D48]/85"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                )}

                {/* Nút đóng nhanh trên Mobile */}
                <button
                  type="button"
                  onClick={closeProductModal}
                  aria-label={t("Đóng", "Close")}
                  className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/70 text-white backdrop-blur-md lg:hidden"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Thanh Thumbnail nhỏ bên dưới Media */}
              <div className="flex items-center gap-2.5 overflow-x-auto border-b border-white/[0.07] bg-[#0B0910] px-5 py-3">
                {mediaSlides.map((slide, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={`${slide.url}-${idx}`}
                      type="button"
                      onClick={() => handleSelectSlide(idx)}
                      className={cn(
                        "relative h-14 w-24 shrink-0 overflow-hidden rounded-xl border transition-all duration-200",
                        isActive
                          ? "border-[#E11D48] ring-2 ring-[#E11D48]/45 shadow-[0_0_16px_rgba(225,29,72,0.4)]"
                          : "border-white/10 opacity-65 hover:opacity-100"
                      )}
                    >
                      {slide.type === "youtube" ? (
                        <div className="relative flex h-full w-full items-center justify-center bg-[#141118]">
                          <Image
                            src={slide.thumb}
                            alt="Video preview"
                            fill
                            sizes="96px"
                            className="object-cover opacity-55"
                          />
                          <Play className="relative h-5 w-5 fill-white text-white drop-shadow" />
                        </div>
                      ) : (
                        <Image
                          src={slide.thumb}
                          alt={`${product.name} ${idx + 1}`}
                          fill
                          sizes="96px"
                          className="object-cover"
                        />
                      )}
                    </button>
                  );
                })}

                <div className="ml-auto hidden shrink-0 items-center gap-1.5 pl-2 sm:flex">
                  {product.frameworks.slice(0, 3).map((fw) => (
                    <span
                      key={fw}
                      className="rounded-lg border border-white/10 bg-[#141118] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#FDA4AF]"
                    >
                      {fw}
                    </span>
                  ))}
                </div>
              </div>

              {/* Mô tả chi tiết + Tính năng nổi bật */}
              <div className="space-y-4 p-5 sm:p-6">
                <p className="text-sm leading-relaxed text-[#D4D0DE]">
                  {product.description || product.shortDescription}
                </p>

                {product.features && product.features.length > 0 && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {product.features.slice(0, 4).map((feat, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-2 rounded-xl border border-white/[0.06] bg-[#13101A] px-3 py-2 text-xs text-[#C7C2D4]"
                      >
                        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF1E42]" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <div className="flex flex-wrap gap-1.5">
                    {product.tags.slice(0, 5).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-white/[0.04] px-2 py-0.5 text-[11px] text-[#9A96A6]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                  <Link
                    href={`/product/${product.slug}`}
                    onClick={closeProductModal}
                    className="inline-flex items-center gap-1 font-semibold text-[#FDA4AF] transition hover:text-white"
                  >
                    {t("Xem đầy đủ hướng dẫn cài đặt", "Open full product page")}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>

            {/* ==================== CỘT PHẢI: THÔNG TIN, HÀNH ĐỘNG, REACTIONS & BÌNH LUẬN ==================== */}
            <aside className="flex w-full shrink-0 flex-col border-t border-white/[0.08] bg-[#110E17] lg:max-h-[92vh] lg:w-[370px] lg:border-l lg:border-t-0">
              {/* Phần đầu cố định */}
              <div className="p-5 pb-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#191422] px-2.5 py-1 text-[11px] font-semibold text-[#D6D2E0]">
                    <FolderOpen className="h-3.5 w-3.5 text-[#FF1E42]" />
                    {product.categoryName}
                  </span>
                  <button
                    type="button"
                    onClick={closeProductModal}
                    aria-label={t("Đóng hộp thoại", "Close modal")}
                    className="hidden h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#191422] text-[#9A96A6] transition hover:border-[#E11D48]/60 hover:text-white lg:flex"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <h2 className="mt-3 font-display text-xl font-bold leading-snug text-white">
                  {product.name}
                </h2>

                {/* Studio / Tác giả + Lượt tải/bán */}
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full ring-1 ring-[#E11D48]/55">
                      <Image
                        src="/branding/logo.png"
                        alt={product.creatorName}
                        fill
                        sizes="36px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1 truncate text-xs font-bold text-white">
                        <span className="truncate">{product.creatorName}</span>
                        {product.creatorVerified && (
                          <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#FF1E42]" />
                        )}
                      </p>
                      <p className="text-[11px] text-[#9A96A6]">
                        {formatDateLocalized(product.createdAt, locale)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 rounded-lg bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-[#D6D2E0]">
                    <Download className="h-3.5 w-3.5 text-[#FDA4AF]" />
                    {product.downloadCount + product.salesCount}
                  </div>
                </div>

                {/* Giá bán nổi bật (VNĐ / USD + quy đổi) */}
                <div className="mt-4 flex items-baseline justify-between rounded-xl border border-white/[0.07] bg-[#0B0910] px-3.5 py-2.5">
                  <div>
                    <span
                      className={cn(
                        "font-display text-xl font-extrabold",
                        product.isFree ? "text-emerald-400" : "text-white"
                      )}
                    >
                      {formatMoney(product.priceCents, {
                        isFree: product.isFree,
                      })}
                    </span>
                    {!product.isFree &&
                      product.compareAtCents &&
                      product.compareAtCents > product.priceCents && (
                        <span className="ml-2 text-xs text-[#9A96A6] line-through">
                          {formatMoney(product.compareAtCents)}
                        </span>
                      )}
                  </div>
                  {!product.isFree && product.priceCents > 0 && (
                    <span className="text-[11px] text-[#9A96A6]">
                      ≈{" "}
                      {formatMoneyStatic(
                        product.priceCents,
                        alternateCurrency,
                        locale
                      )}
                    </span>
                  )}
                </div>

                {/* Nút CTA chính nổi bật */}
                <div className="mt-3.5 space-y-2">
                  {hasFreeDownloadLink ? (
                    <a
                      href={freeDownloadHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        notify(
                          t(
                            "Đang mở link tải xuống miễn phí...",
                            "Opening free download link..."
                          )
                        )
                      }
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-extrabold text-black shadow-[0_0_26px_rgba(16,185,129,0.45)] transition hover:bg-emerald-400"
                    >
                      <Download className="h-4 w-4" />
                      {t("Tải Xuống Miễn Phí", "Download Free Now")}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={handleBuyNow}
                      className="btn-crimson-glow flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white"
                    >
                      {product.isFree ? (
                        <>
                          <Download className="h-4 w-4" />
                          {t("Nhận Tài Nguyên Miễn Phí", "Download Free Resource")}
                        </>
                      ) : (
                        <>
                          <ShoppingCart className="h-4 w-4" />
                          {t("Mua Ngay", "Purchase Resource")}
                        </>
                      )}
                    </button>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    {hasFreeDownloadLink ? (
                      <Link
                        href={`/product/${product.slug}`}
                        onClick={closeProductModal}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#181420] py-2 text-xs font-semibold text-white transition hover:border-emerald-400/60"
                      >
                        <ExternalLink className="h-3.5 w-3.5 text-emerald-400" />
                        {t("Chi Tiết", "Full Page")}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => addToCart(product, true)}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#181420] py-2 text-xs font-semibold text-white transition hover:border-[#E11D48]/60"
                      >
                        <ShoppingCart className="h-3.5 w-3.5 text-[#FF1E42]" />
                        {t("Thêm Giỏ", "Add Cart")}
                      </button>
                    )}
                    <a
                      href={
                        product.discordPurchaseUrl ||
                        product.discordTicketUrl ||
                        siteConfig.discordTicketUrl
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-[#E11D48]/35 bg-[#E11D48]/12 py-2 text-xs font-semibold text-[#FECDD3] transition hover:bg-[#E11D48]/25"
                    >
                      <Ticket className="h-3.5 w-3.5 text-[#FF1E42]" />
                      {product.discordPurchaseUrl
                        ? t("Xem Trên Discord", "View on Discord")
                        : t("Ticket Discord", "Discord Ticket")}
                    </a>
                  </div>

                  {/* Hàng Save + Report giống thiết kế mẫu */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product)}
                      className={cn(
                        "flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition",
                        wishlisted
                          ? "border-[#E11D48] bg-[#E11D48]/20 text-[#FDA4AF]"
                          : "border-white/10 bg-[#16121E] text-[#C8C3D4] hover:border-white/25 hover:text-white"
                      )}
                    >
                      <Bookmark
                        className={cn(
                          "h-3.5 w-3.5",
                          wishlisted && "fill-[#E11D48] text-[#E11D48]"
                        )}
                      />
                      {wishlisted ? t("Đã Lưu", "Saved") : t("Lưu", "Save")}
                    </button>
                    <Link
                      href="/support"
                      onClick={closeProductModal}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#16121E] py-2 text-xs font-semibold text-[#C8C3D4] transition hover:border-white/25 hover:text-white"
                    >
                      <Flag className="h-3.5 w-3.5" />
                      {t("Báo Lỗi", "Report")}
                    </Link>
                  </div>
                </div>

                {/* Khu vực Cảm xúc (Reactions) tương tác có hiệu ứng nảy */}
                <div className="mt-4 border-t border-white/[0.07] pt-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">
                      {t("Cảm xúc", "Reactions")}
                    </span>
                    <span className="text-[11px] text-[#9A96A6]">
                      {totalReactions} {t("lượt", "total")}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                    {REACTIONS.map((item) => {
                      const active = myReaction === item.key;
                      const bursting = burstKey === item.key;
                      return (
                        <motion.button
                          key={item.key}
                          type="button"
                          whileTap={{ scale: 0.88 }}
                          onClick={() => handleReaction(item.key)}
                          className={cn(
                            "relative flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition",
                            active
                              ? "border-[#E11D48] bg-[#E11D48]/22 text-white shadow-[0_0_16px_rgba(225,29,72,0.35)]"
                              : "border-white/[0.08] bg-[#16121E] text-[#C8C3D4] hover:border-[#E11D48]/45 hover:text-white"
                          )}
                        >
                          <motion.span
                            animate={
                              bursting
                                ? { scale: [1, 1.5, 1], rotate: [0, -12, 10, 0] }
                                : { scale: 1 }
                            }
                            transition={{ duration: 0.35 }}
                          >
                            {item.emoji}
                          </motion.span>
                          <span>{reactionCounts[item.key]}</span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Khu vực Bình luận / Đánh giá cuộn mượt */}
              <div className="flex min-h-0 flex-1 flex-col border-t border-white/[0.07] bg-[#0D0A12] px-5 py-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">
                    {t("Bình luận", "Comments")} ({reviews.length})
                  </span>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((starVal) => (
                      <button
                        key={starVal}
                        type="button"
                        onClick={() => setCommentRating(starVal)}
                        aria-label={`${starVal} stars`}
                        className="p-0.5"
                      >
                        <Star
                          className={cn(
                            "h-3 w-3",
                            starVal <= commentRating
                              ? "fill-amber-400 text-amber-400"
                              : "text-white/20"
                          )}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <form onSubmit={handleCommentSubmit} className="mt-2.5">
                  <div className="relative">
                    <input
                      type="text"
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder={
                        session?.user
                          ? t("Thêm bình luận...", "Add a comment...")
                          : t("Đăng nhập để bình luận...", "Sign in to comment...")
                      }
                      className="h-10 w-full rounded-xl border border-white/10 bg-[#15111D] pl-3.5 pr-10 text-xs text-white placeholder-[#8D889B] focus:border-[#E11D48] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={submittingComment}
                      aria-label={t("Gửi bình luận", "Post comment")}
                      className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg bg-[#E11D48]/20 text-[#FDA4AF] transition hover:bg-[#E11D48] hover:text-white disabled:opacity-50"
                    >
                      {submittingComment ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ArrowRight className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                  {commentError && (
                    <p className="mt-1 text-[11px] text-red-400">
                      {commentError}
                    </p>
                  )}
                </form>

                {/* Danh sách bình luận */}
                <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1">
                  {loadingReviews && reviews.length === 0 ? (
                    <div className="flex items-center justify-center py-6 text-xs text-[#9A96A6]">
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin text-[#E11D48]" />
                      {t("Đang tải bình luận...", "Loading comments...")}
                    </div>
                  ) : reviews.length === 0 ? (
                    <div className="py-5 text-center text-xs text-[#7E798E]">
                      {t("Chưa có bình luận nào.", "No comments yet.")}
                    </div>
                  ) : (
                    reviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="rounded-xl border border-white/[0.06] bg-[#15111D] p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1 truncate text-xs font-semibold text-white">
                            {rev.authorName}
                            {rev.isVerifiedPurchase && (
                              <BadgeCheck className="h-3 w-3 text-emerald-400" />
                            )}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] text-amber-400">
                            <Star className="h-2.5 w-2.5 fill-amber-400" />
                            {rev.rating}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#C7C2D4]">
                          {rev.comment}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                {/* Nút xem chi tiết đầy đủ */}
                <Link
                  href={`/product/${product.slug}`}
                  onClick={closeProductModal}
                  className="mt-3 flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#15111D] py-2 text-[11px] font-semibold text-[#FDA4AF] transition hover:border-[#E11D48]/50 hover:text-white"
                >
                  <Send className="h-3 w-3" />
                  {t("Mở trang sản phẩm đầy đủ", "Open Full Product Page")}
                </Link>
              </div>
            </aside>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
