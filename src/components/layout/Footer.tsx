import Link from "next/link";
import { ArrowUpRight, MessageSquare, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import type { PublicSiteConfig } from "@/types/marketplace";

export function Footer({ siteConfig }: { siteConfig: PublicSiteConfig }) {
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
              Hệ thống cửa hàng tài nguyên game cao cấp của{" "}
              <strong className="text-white">ANGELOFBKM STUDIO</strong> — chuyên
              Launcher FiveM, Scripts, Maps/MLO, UI Launcher, Minecraft Modpack,
              Discord Bot &amp; Dịch vụ Cày Thuê uy tín 24/7.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <a
                href={siteConfig.discordInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-crimson-glow inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-white"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Tham Gia Discord
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              <Link
                href="/support"
                className="inline-flex items-center rounded-xl border border-white/10 bg-[#141118] px-4 py-2 text-xs font-semibold text-white transition hover:border-[#E11D48]/50"
              >
                Trung Tâm Hỗ Trợ
              </Link>
            </div>
          </div>

          {/* Gian Hàng */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
              Gian Hàng
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#9A96A6]">
              <li>
                <Link href="/store" className="transition hover:text-white">
                  Tất Cả Sản Phẩm
                </Link>
              </li>
              <li>
                <Link href="/fivem" className="transition hover:text-white">
                  Tài Nguyên FiveM
                </Link>
              </li>
              <li>
                <Link href="/minecraft" className="transition hover:text-white">
                  Minecraft Modpack
                </Link>
              </li>
              <li>
                <Link href="/roblox" className="transition hover:text-white">
                  Dịch Vụ Cày Thuê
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
              Studio &amp; Tài Khoản
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#9A96A6]">
              <li>
                <Link href="/services" className="transition hover:text-white">
                  Đặt Thiết Kế Riêng
                </Link>
              </li>
              <li>
                <Link href="/community" className="transition hover:text-white">
                  Cộng Đồng Discord
                </Link>
              </li>
              <li>
                <Link href="/support" className="transition hover:text-white">
                  Hỗ Trợ &amp; Ticket
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="transition hover:text-white">
                  Trang Tài Khoản
                </Link>
              </li>
              <li>
                <Link href="/admin" className="transition hover:text-white">
                  Quản Trị (Admin)
                </Link>
              </li>
            </ul>
          </div>

          {/* Chính Sách & Bảo Mật */}
          <div className="lg:col-span-3">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
              Chính Sách &amp; An Toàn
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#9A96A6]">
              <li>
                <Link
                  href="/legal/terms"
                  className="transition hover:text-white"
                >
                  Điều Khoản Dịch Vụ
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/privacy"
                  className="transition hover:text-white"
                >
                  Chính Sách Bảo Mật
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/refunds"
                  className="transition hover:text-white"
                >
                  Bàn Giao &amp; Hoàn Tiền
                </Link>
              </li>
            </ul>

            <div className="mt-5 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                Cam Kết An Toàn Tuyệt Đối
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[#9A96A6]">
                ANGELOFBKM STUDIO không bao giờ yêu cầu mật khẩu hay cookie tài
                khoản của khách hàng.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/[0.07] pt-6 text-xs text-[#9A96A6] sm:flex-row">
          <p>
            © {new Date().getFullYear()} ANGELOFBKM STUDIO. Mọi quyền được bảo
            lưu.
          </p>
          <p className="text-center sm:text-right">
            Không liên kết chính thức với Rockstar Games, Cfx.re, Mojang AB,
            Roblox Corp hay Discord Inc.
          </p>
        </div>
      </div>
    </footer>
  );
}
