"use client";

import Image from "next/image";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { FooterHalftoneWave } from "@/components/ui/StudioBackdrops";
import { useStore } from "@/components/providers/StoreProvider";
import type { PublicSiteConfig } from "@/types/marketplace";

export function Footer({ siteConfig }: { siteConfig: PublicSiteConfig }) {
  const { t, locale, setLocale, currency, setCurrency } = useStore();

  return (
    <footer className="relative z-10 flex w-full flex-col items-center justify-center bg-black pt-0 text-white">
      <div className="w-full bg-black">
        {/* Exact Wats Studio 3-Column Minimalist Footer Grid (`XV`) */}
        <div className="container-fluid section-px-fluid relative z-10 border-t border-white/[0.08] pt-14 pb-6">
          <div className="grid grid-cols-1 gap-12 md:grid-cols-3">
            {/* Col 1: Brand Crest + Short Bio */}
            <div className="flex flex-col gap-4 text-left">
              <Link href="/" className="flex w-fit items-center gap-3">
                <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full">
                  <Image
                    src="/branding/logo-rounded.png"
                    alt="ANGELOFBKM STUDIO"
                    fill
                    sizes="48px"
                    className="object-contain"
                  />
                </span>
                <span className="font-display text-[18px] font-semibold tracking-tight text-white">
                  ANGELOFBKM STUDIO
                </span>
              </Link>
              <p className="max-w-xs text-[13px] leading-relaxed text-white/45">
                {t(
                  "Tài nguyên FiveM Launcher, Scripts, Maps/MLO, Minecraft Modpack, Discord Bot & Dịch vụ Cày Thuê xây dựng cho hiệu năng & độ ổn định tối đa.",
                  "Premium FiveM scripts, launchers, Minecraft modpacks, Discord bots & services built for performance and reliability."
                )}
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setLocale(locale === "vi" ? "en" : "vi")}
                  className="rounded-full border border-white/15 bg-white/[0.04] px-3 py-1 text-[11px] font-semibold text-white/80 transition hover:border-white/35 hover:text-white"
                >
                  {locale === "vi" ? "VI → EN" : "EN → VI"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCurrency(currency === "VND" ? "USD" : "VND")
                  }
                  className="rounded-full border border-white/15 bg-white/[0.04] px-3 py-1 text-[11px] font-semibold text-white/80 transition hover:border-white/35 hover:text-white"
                >
                  {currency === "VND" ? "₫ VNĐ → $" : "$ USD → ₫"}
                </button>
              </div>
            </div>

            {/* Col 2: Navigation */}
            <div className="flex flex-col gap-4 text-left">
              <p className="text-[13px] font-semibold text-white/80">
                {t("Điều Hướng", "Navigation")}
              </p>
              <nav className="flex flex-col gap-2.5">
                <Link
                  href="/"
                  className="w-fit text-[14px] text-white/55 transition-colors hover:text-white"
                >
                  {t("Trang Chủ", "Home")}
                </Link>
                <Link
                  href="/store"
                  className="w-fit text-[14px] text-white/55 transition-colors hover:text-white"
                >
                  {t("Gian Hàng Tổng Hợp", "All Store")}
                </Link>
                <Link
                  href="/fivem"
                  className="w-fit text-[14px] text-white/55 transition-colors hover:text-white"
                >
                  FiveM Resources
                </Link>
                <Link
                  href="/minecraft"
                  className="w-fit text-[14px] text-white/55 transition-colors hover:text-white"
                >
                  Minecraft Modpack
                </Link>
                <Link
                  href="/services"
                  className="w-fit text-[14px] text-white/55 transition-colors hover:text-white"
                >
                  {t("Dịch Vụ & Cày Thuê", "Services & Boosting")}
                </Link>
                <a
                  href={siteConfig.discordInviteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-fit text-[14px] text-white/55 transition-colors hover:text-white"
                >
                  Discord
                </a>
              </nav>
            </div>

            {/* Col 3: Powered By & Policies */}
            <div className="flex flex-col gap-4 text-left">
              <p className="text-[13px] font-semibold text-white/80">
                {t("Hệ Thống & Chính Sách", "System & Policies")}
              </p>
              <div className="inline-flex w-fit items-center gap-2 text-[14px] font-semibold text-white/80">
                <ShieldCheck className="h-4 w-4 text-[#4ade80]" />
                <span>Discord Bot · Auto VietQR 24/7</span>
              </div>
              <p className="max-w-xs text-[13px] leading-relaxed text-white/45">
                {t(
                  "Đồng bộ trực tiếp với 7 phòng Gian Hàng Discord, xuất hóa đơn tự động và cam kết không bao giờ yêu cầu mật khẩu khách hàng.",
                  "Synced live with 7 Discord Storefront rooms, automated billing, and a strict zero-password safety guarantee."
                )}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-white/55">
                <Link href="/legal/terms" className="hover:text-white">
                  {t("Điều khoản", "Terms")}
                </Link>
                <Link href="/legal/privacy" className="hover:text-white">
                  {t("Bảo mật", "Privacy")}
                </Link>
                <Link href="/legal/refunds" className="hover:text-white">
                  {t("Hoàn tiền", "Refunds")}
                </Link>
                <Link href="/admin" className="hover:text-white">
                  Admin
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Exact Wats Studio Interactive WebGL 45° Halftone Wave Footer Banner */}
        <div
          className="studio-footer-banner"
          aria-label="ANGELOFBKM STUDIO halftone wave banner"
        >
          <FooterHalftoneWave className="absolute inset-0 z-0" />
          <div className="studio-footer-banner-inner">
            <div className="flex flex-col items-start gap-1.5 text-left">
              <Link
                href="/"
                className="font-display text-[clamp(16px,1.8vw,21px)] font-extrabold uppercase tracking-[-0.04em] text-white transition-opacity hover:opacity-78"
              >
                ANGELOFBKM STUDIO
              </Link>
              <span className="text-[11.5px] font-medium tracking-[-0.01em] text-white/85">
                © {new Date().getFullYear()} ANGELOFBKM STUDIO.{" "}
                {t("Mọi quyền được bảo lưu.", "All rights reserved.")}
              </span>
            </div>
            <p className="text-left text-[clamp(12px,1.1vw,14px)] font-semibold tracking-[-0.015em] text-white sm:text-right">
              『Built for live FiveM servers, Nothing less.』
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
