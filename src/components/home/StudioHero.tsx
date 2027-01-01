"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useScroll, useTransform } from "framer-motion";
import {
  ArrowRight,
  Flame,
  Headphones,
  Layers,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Zap,
} from "lucide-react";
import {
  HeroStudioMatrix,
  StudioLiquidVeil,
} from "@/components/ui/StudioBackdrops";
import { useStore } from "@/components/providers/StoreProvider";
import type { DiscordGuildStats } from "@/lib/discord/studio";

interface StudioHeroProps {
  guildStats: DiscordGuildStats;
  discordInviteUrl: string;
  totalProducts: number;
}

/** Faceted emerald crystal gem emblem matching Wats Studio's exact headline accent */
function CrystalEmblem() {
  return (
    <svg
      viewBox="0 0 64 64"
      className="h-[0.86em] w-[0.86em] shrink-0 drop-shadow-[0_0_16px_rgba(52,211,153,0.45)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="gemBright" x1="16" y1="8" x2="36" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6ee7b7" />
          <stop offset="48%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id="gemMid" x1="30" y1="16" x2="54" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14b8a6" />
          <stop offset="100%" stopColor="#0f766e" />
        </linearGradient>
        <linearGradient id="gemDark" x1="32" y1="32" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#065f46" />
          <stop offset="100%" stopColor="#022c22" />
        </linearGradient>
        <radialGradient id="gemCenter" cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#ecfeff" />
          <stop offset="55%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#059669" />
        </radialGradient>
      </defs>
      <g transform="rotate(-10 32 32)">
        <polygon points="32,8 32,32 25.5,25.5" fill="url(#gemBright)" />
        <polygon points="32,8 38.5,25.5 32,32" fill="url(#gemMid)" />
        <polygon points="56,32 32,32 38.5,25.5" fill="url(#gemMid)" />
        <polygon points="56,32 38.5,38.5 32,32" fill="url(#gemDark)" />
        <polygon points="32,56 32,32 38.5,38.5" fill="url(#gemDark)" />
        <polygon points="32,56 25.5,38.5 32,32" fill="url(#gemMid)" />
        <polygon points="8,32 32,32 25.5,25.5" fill="url(#gemBright)" />
        <polygon points="8,32 25.5,38.5 32,32" fill="url(#gemMid)" />
        <polygon points="32,28.5 35.5,32 32,35.5 28.5,32" fill="url(#gemCenter)" />
      </g>
      <circle cx="17" cy="18" r="1.2" fill="#34d399" opacity="0.8" />
      <circle cx="47" cy="17" r="1.0" fill="#10b981" opacity="0.75" />
      <circle cx="49" cy="46" r="1.3" fill="#059669" opacity="0.7" />
    </svg>
  );
}

export function StudioHero({
  guildStats,
  discordInviteUrl,
  totalProducts,
}: StudioHeroProps) {
  const router = useRouter();
  const { locale, t } = useStore();
  const heroRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  // Exact Wats Studio scroll parallax curves
  const textY = useTransform(scrollYProgress, [0, 1], [0, -76]);
  const textOpacity = useTransform(scrollYProgress, [0, 0.72], [1, 0]);
  const textScale = useTransform(scrollYProgress, [0, 1], [1, 0.96]);

  const artY = useTransform(scrollYProgress, [0, 1], [0, 96]);
  const artScale = useTransform(scrollYProgress, [0, 1], [1, 1.06]);
  const artOpacity = useTransform(scrollYProgress, [0, 0.9], [1, 0.18]);

  const promises = [
    {
      icon: Zap,
      title: t("Giao Hàng Tức Thì", "Instant Delivery"),
      subtitle: t(
        "Thanh toán VietQR / USD & bàn giao 24/7",
        "Auto VietQR / USD & delivery 24/7"
      ),
    },
    {
      icon: RefreshCw,
      title: t("Cập Nhật Miễn Phí", "Free Updates"),
      subtitle: t(
        "Hỗ trợ cập nhật phiên bản mới liên tục",
        "All future versions included"
      ),
    },
    {
      icon: Layers,
      title: t("Đồng Bộ 7 Phòng Discord", "7 Discord Rooms Sync"),
      subtitle: t(
        "Đăng 1 lần hiện đồng thời Web & Discord",
        "Synced live across Web & Discord"
      ),
    },
    {
      icon: Headphones,
      title: t("Hỗ Trợ 24/7", "24/7 Support"),
      subtitle: t(
        "Đội ngũ Admin & Staff hỗ trợ mỗi ngày",
        "Discord support, every day"
      ),
    },
  ];

  function scrollToFeatured() {
    const target = document.getElementById("paid");
    if (target) {
      target.scrollIntoView({ behavior: "smooth" });
    } else {
      router.push("/store");
    }
  }

  return (
    <div className="relative flex flex-col justify-between overflow-hidden bg-black lg:min-h-screen">
      {/* Layer 1: Exact Wats Studio WebGL2 Cool-Silver Liquid Silk Veil */}
      <StudioLiquidVeil />

      {/* Layer 2: Full-Hero Section with Full-Bleed ASCII Crest & Left-Aligned Typography */}
      <section
        ref={heroRef}
        className="relative z-10 flex flex-1 items-end overflow-hidden bg-transparent lg:items-center"
      >
        {/* Full-bleed background ASCII Matrix Crest + SVG Hover Callouts (exact Wats `oV`) */}
        <motion.div
          className="pointer-events-none absolute inset-0 will-change-transform"
          style={{ y: artY, scale: artScale, opacity: artOpacity }}
        >
          <HeroStudioMatrix />
        </motion.div>

        {/* Exact Wats Studio Hero Content Container */}
        <div className="relative z-10 mx-auto w-full max-w-[1280px] px-5 pt-[325px] pb-10 sm:px-6 sm:pt-[370px] lg:pt-36 lg:pb-12">
          <motion.div
            style={{ y: textY, opacity: textOpacity, scale: textScale }}
            className="mx-auto max-w-[600px] text-center will-change-transform lg:mx-0 lg:text-left"
          >
            {/* Exact Wats Studio 2-line Hero Headline */}
            <h1 className="font-display text-[32px] font-semibold leading-[1.12] tracking-[-0.035em] sm:text-[46px] lg:text-[56px]">
              <span className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 sm:gap-x-3 lg:justify-start">
                <span className="inline-flex items-center gap-2">
                  <CrystalEmblem />
                  <span className="text-white">
                    {t("Tài Nguyên", "Scripts")}
                  </span>
                </span>
                <span className="text-white/35">
                  {t("xây dựng cho", "built for")}
                </span>
              </span>

              <span className="mt-1 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 sm:gap-x-3 lg:justify-start">
                <span className="text-white/35">
                  {t("server", "live")}
                </span>
                <span className="inline-flex items-center gap-2">
                  <Flame
                    className="h-[0.78em] w-[0.78em] shrink-0 text-[#f97316] drop-shadow-[0_0_16px_rgba(249,115,22,0.55)]"
                    aria-hidden="true"
                  />
                  <span className="fivem-glow-text" data-glow="FiveM">
                    FiveM
                  </span>
                </span>
                <span className="text-white/85">
                  {t("& Gaming", "servers")}
                </span>
              </span>
            </h1>

            {/* Subtitle */}
            <p className="mx-auto mt-4 max-w-[350px] text-[14px] leading-[1.6] text-white/65 sm:mt-5 sm:max-w-[460px] sm:text-[16px] md:text-[18px] lg:mx-0">
              {locale === "vi"
                ? "ANGELOFBKM STUDIO xây dựng Launcher FiveM, Scripts, Maps/MLO, Minecraft Modpack, Discord Bot & Dịch vụ Cày Thuê — đồng bộ trực tiếp với Server Discord."
                : "ANGELOFBKM STUDIO builds FiveM Launchers, Scripts, Maps/MLO, Minecraft Modpacks, Discord Bots & Boosting Services — synced directly with our Discord."}
            </p>

            {/* Exact Wats Studio Pill CTA Pair */}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5 sm:mt-8 sm:gap-3.5 lg:justify-start">
              <button
                type="button"
                onClick={scrollToFeatured}
                className="studio-btn-chrome group inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-5 text-[13px] font-medium active:scale-[0.98] sm:h-11 sm:px-6 sm:text-[14px]"
              >
                <span>{t("Xem sản phẩm", "Browse releases")}</span>
                <ArrowRight className="h-[15px] w-[15px] stroke-[2.25]" />
              </button>

              <a
                href={discordInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="studio-btn-dark group inline-flex h-10 items-center gap-2.5 rounded-full px-5 text-[13px] font-medium active:scale-[0.98] sm:h-11 sm:px-6 sm:text-[14px]"
              >
                <MessageSquare className="h-[15px] w-[15px] shrink-0 text-white/90 transition-colors group-hover:text-white" />
                <span>{t("Tham gia Discord", "Join Discord")}</span>
              </a>
            </div>

            {/* Exact Wats Studio Inline Checkmark Trust Bar */}
            <p className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] font-medium text-white/65 sm:mt-7 lg:justify-start">
              <span className="inline-flex items-center gap-1.5">
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                  <path
                    d="M3.5 8.5 6.6 11.4 12.5 5"
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>{t("Giao tự động 24/7", "Instant delivery")}</span>
              </span>

              <span className="inline-flex items-center gap-1.5">
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                  <path
                    d="M3.5 8.5 6.6 11.4 12.5 5"
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="tabular-nums">
                  {guildStats.connected
                    ? `${guildStats.onlineCount} Online · ${guildStats.memberCount} ${t("TV", "Members")}`
                    : `${totalProducts}+ ${t("sản phẩm", "releases")}`}
                </span>
              </span>

              <span className="inline-flex items-center gap-1.5">
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                  <path
                    d="M3.5 8.5 6.6 11.4 12.5 5"
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="tabular-nums">5.0/5</span>
              </span>

              <Link
                href="/legal/refunds"
                className="group inline-flex items-center gap-1.5 text-white/85 transition-colors hover:text-white"
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-white/55 transition-colors group-hover:text-white/85" />
                <span className="underline decoration-white/30 underline-offset-4 group-hover:decoration-white/75">
                  {t("Chính sách hoàn tiền", "Refund policy")}
                </span>
              </Link>
            </p>
          </motion.div>
        </div>
      </section>

      {/* Bottom Hero Strip: Exact Wats Studio `pV` 4-Column Feature Row */}
      <section className="section-px-fluid relative z-10 px-4 pt-4 pb-10 sm:pt-6 sm:pb-12 lg:pt-4 lg:pb-14">
        <div className="container-fluid mx-auto max-w-7xl">
          <div className="grid grid-cols-2 gap-x-6 gap-y-6 lg:flex lg:items-center lg:justify-between lg:gap-x-8">
            {promises.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex flex-col items-center gap-2 text-center lg:flex-row lg:items-center lg:gap-3.5 lg:text-left"
                >
                  <Icon
                    size={20}
                    strokeWidth={1.65}
                    className="shrink-0 text-white/75"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold leading-snug tracking-[-0.01em] text-white/95 sm:text-[14.5px] lg:whitespace-nowrap">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[11.5px] leading-snug text-white/50 sm:text-[12.5px] lg:whitespace-nowrap">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
