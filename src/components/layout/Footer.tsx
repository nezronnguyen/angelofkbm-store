"use client";

import Link from "next/link";
import { ArrowUpRight, MessageSquare, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useStore } from "@/components/providers/StoreProvider";
import type { PublicSiteConfig } from "@/types/marketplace";

export function Footer({ siteConfig }: { siteConfig: PublicSiteConfig }) {
  const { t, locale, setLocale, currency, setCurrency } = useStore();

  return (
    <footer className="relative mt-24 border-t border-white/[0.07] bg-[#09080D]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#E11D48]/75 to-transparent"
      />
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Thương hiệu */}
          <div className="lg:col-span-4">
            <BrandLogo />
            <p className="mt-4 text-xs font-bold uppercase tracking-[0.24em] text-[#FF1E42]">
              DREAM • CREATE • GROW
            </p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#9A96A6]">
              {t(
                "Hệ thống cửa hàng tài nguyên game cao cấp của ANGELOFBKM STUDIO — chuyên Launcher FiveM, Scripts, Maps/MLO, UI Launcher, Minecraft Modpack, Discord Bot & Dịch vụ Cày Thuê uy tín 24/7.",
                "Premium gaming marketplace by ANGELOFBKM STUDIO — FiveM Launchers, Scripts, Maps/MLO, UI Launchers, Minecraft Modpacks, Discord Bots & Safe Co-Op Boosting 24/7."
              )}
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <a
                href={siteConfig.discordInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-crimson-glow inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-white"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                {t("Tham Gia Discord", "Join Discord")}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              <Link
                href="/support"
                className="inline-flex items-center rounded-xl border border-white/10 bg-[#141118] px-4 py-2 text-xs font-semibold text-white transition hover:border-[#E11D48]/50"
              >
                {t("Trung Tâm Hỗ Trợ", "Support Center")}
              </Link>
            </div>
          </div>

          {/* Gian Hàng */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
              {t("Gian Hàng", "Marketplace")}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#9A96A6]">
              <li>
                <Link href="/store" className="transition hover:text-white">
                  {t("Tất Cả Sản Phẩm", "All Products")}
                </Link>
              </li>
              <li>
                <Link href="/fivem" className="transition hover:text-white">
                  {t("Tài Nguyên FiveM", "FiveM Resources")}
                </Link>
              </li>
              <li>
                <Link href="/minecraft" className="transition hover:text-white">
                  {t("Minecraft Modpack", "Minecraft Modpacks")}
                </Link>
              </li>
              <li>
                <Link href="/roblox" className="transition hover:text-white">
                  {t("Dịch Vụ Cày Thuê", "Boosting Services")}
                </Link>
              </li>
              <li>
                <Link
                  href="/discord-store"
                  className="transition hover:text-white"
                >
                  Discord Store &amp; Bot
                </Link>
              </li>
            </ul>
          </div>

          {/* Studio & Tài Khoản */}
          <div className="lg:col-span-3">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
              {t("Studio & Tài Khoản", "Studio & Account")}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#9A96A6]">
              <li>
                <Link href="/services" className="transition hover:text-white">
                  {t("Đặt Thiết Kế Riêng", "Custom Services")}
                </Link>
              </li>
              <li>
                <Link href="/community" className="transition hover:text-white">
                  {t("Cộng Đồng Discord", "Discord Community")}
                </Link>
              </li>
              <li>
                <Link href="/support" className="transition hover:text-white">
                  {t("Hỗ Trợ & Ticket", "Support & Tickets")}
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="transition hover:text-white">
                  {t("Trang Tài Khoản", "User Dashboard")}
                </Link>
              </li>
              <li>
                <Link href="/admin" className="transition hover:text-white">
                  {t("Quản Trị (Admin)", "Admin Console")}
                </Link>
              </li>
            </ul>
          </div>

          {/* Chính Sách & Bảo Mật */}
          <div className="lg:col-span-3">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
              {t("Chính Sách & An Toàn", "Policies & Safety")}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#9A96A6]">
              <li>
                <Link
                  href="/legal/terms"
                  className="transition hover:text-white"
                >
                  {t("Điều Khoản Dịch Vụ", "Terms of Service")}
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/privacy"
                  className="transition hover:text-white"
                >
                  {t("Chính Sách Bảo Mật", "Privacy Policy")}
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/refunds"
                  className="transition hover:text-white"
                >
                  {t("Bàn Giao & Hoàn Tiền", "Delivery & Refunds")}
                </Link>
              </li>
            </ul>

            <div className="mt-5 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                {t("Cam Kết An Toàn Tuyệt Đối", "Zero-Password Safety")}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[#9A96A6]">
                {t(
                  "ANGELOFBKM STUDIO không bao giờ yêu cầu mật khẩu hay cookie tài khoản của khách hàng.",
                  "ANGELOFBKM STUDIO never asks for customer passwords, 2FA codes, or account cookies."
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/[0.07] pt-6 text-xs text-[#9A96A6] sm:flex-row">
          <p>
            © {new Date().getFullYear()} ANGELOFBKM STUDIO.{" "}
            {t("Mọi quyền được bảo lưu.", "All rights reserved.")}
          </p>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setLocale(locale === "vi" ? "en" : "vi")}
              className="rounded-lg border border-white/10 bg-[#141118] px-2.5 py-1 text-[11px] font-semibold text-white hover:border-[#E11D48]/50"
            >
              {locale === "vi" ? "Tiếng Việt → EN" : "English → VI"}
            </button>
            <button
              type="button"
              onClick={() => setCurrency(currency === "VND" ? "USD" : "VND")}
              className="rounded-lg border border-white/10 bg-[#141118] px-2.5 py-1 text-[11px] font-semibold text-[#FDA4AF] hover:border-[#E11D48]/50"
            >
              {currency === "VND" ? "₫ VNĐ → $ USD" : "$ USD → ₫ VNĐ"}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
