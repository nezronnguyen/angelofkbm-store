import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Blocks,
  Code2,
  Cpu,
  Gamepad2,
  MessageSquare,
  Server,
  Wrench,
} from "lucide-react";
import { getProducts, getPublicSiteConfig } from "@/lib/data/marketplace";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { ServiceRequestForm } from "@/components/services/ServiceRequestForm";
import { RevealIn, ScrollScaleCard } from "@/components/ui/StudioEffects";
import { tr } from "@/lib/i18n";
import { getServerPreferences } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dịch Vụ Thiết Kế & Lập Trình | Custom Studio Services",
  description:
    "Nhận làm Launcher FiveM, UI Launcher, Script FiveM, Server Minecraft, Discord Bot quản lý Store & dịch vụ Cày Thuê theo yêu cầu tại ANGELOFBKM STUDIO.",
};

export default async function ServicesPage() {
  const [serviceProducts, siteConfig, prefs] = await Promise.all([
    getProducts({ marketplace: "SERVICES" }),
    getPublicSiteConfig(),
    getServerPreferences(),
  ]);
  const t = (vi: string, en: string) => tr(prefs.locale, vi, en);

  const serviceTracks = [
    {
      icon: Server,
      title: t("Thiết Kế Server FiveM Trọn Gói", "Turnkey FiveM Server Build"),
      desc: t(
        "Xây dựng hoàn chỉnh server QBOX / QBCore / ESX, hệ thống kinh tế, giao diện NUI tối màu, bảo mật & triển khai VPS.",
        "Complete QBOX/QBCore/ESX server architecture, economy balance, dark NUI design, security hardening & deployment."
      ),
      href: "/product/custom-fivem-server-development-service",
      priceLabel: t("Liên hệ báo giá", "Custom Quote"),
    },
    {
      icon: Code2,
      title: t("Code Script & Launcher FiveM Riêng", "Custom FiveM Scripts & Launcher"),
      desc: t(
        "Lập trình tính năng độc quyền bằng Lua, TypeScript, React NUI & Launcher chống cheat theo thương hiệu server của bạn.",
        "Bespoke Lua/TypeScript/React NUI features and branded anti-cheat FiveM Launchers."
      ),
      href: "/product/custom-fivem-script-engineering",
      priceLabel: t("Liên hệ báo giá", "Custom Quote"),
    },
    {
      icon: Blocks,
      title: t("Setup Server & Modpack Minecraft", "Minecraft Server & Modpack Setup"),
      desc: t(
        "Cấu hình Paper / Purpur / Velocity, Modpack RPG tối ưu FPS, hệ thống menu, nhiệm vụ & đồng bộ DiscordSRV.",
        "Paper/Purpur/Velocity network tuning, FPS-optimized RPG modpacks, custom menus & DiscordSRV sync."
      ),
      href: "/product/celestial-smp-network-server-setup",
      priceLabel: t("Liên hệ báo giá", "Custom Quote"),
    },
    {
      icon: Wrench,
      title: t("Thiết Kế UI Launcher & Đồ Họa", "Launcher UI & Brand Design"),
      desc: t(
        "Thiết kế giao diện UI Launcher, logo, banner Discord, tấm vé Ticket VIP đồng bộ nhận diện thương hiệu.",
        "Custom Launcher UI, logos, Discord banners, and VIP ticket artwork tailored to your brand."
      ),
      href: "/product/custom-minecraft-mod-plugin-development",
      priceLabel: t("Liên hệ báo giá", "Custom Quote"),
    },
    {
      icon: Gamepad2,
      title: t("Dịch Vụ Cày Thuê Uy Tín", "Safe Co-Op Boosting"),
      desc: t(
        "Cày cấp, vượt ải, săn đồ co-op trực tiếp nhanh chóng, an toàn tuyệt đối, không bao giờ hỏi mật khẩu.",
        "Fast live co-op leveling, raids and gear carries — 100% password-free safety."
      ),
      href: "/roblox",
      priceLabel: t("Giá cạnh tranh", "Best Rates"),
    },
    {
      icon: Cpu,
      title: t("Code Discord Bot & Website Store", "Discord Bots & Store Websites"),
      desc: t(
        "Phát triển Bot quản lý Store, Ticket tự động, thanh toán VietQR/SePay và Website gian hàng đồng bộ thời gian thực.",
        "Full Store Management Discord Bots, automated Tickets, VietQR billing & live synced Storefront websites."
      ),
      href: "#request-quote",
      priceLabel: t("Báo giá riêng", "Request Quote"),
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <section className="rounded-3xl border border-[#E11D48]/30 bg-[#0E0C12] p-8 sm:p-10">
        <span className="inline-flex items-center rounded-full border border-[#E11D48]/35 bg-[#E11D48]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FDA4AF]">
          ANGELOFBKM STUDIO • {t("Kỹ Thuật & Thiết Kế", "Engineering & Design")}
        </span>
        <h1 className="text-chrome mt-4 font-display text-3xl font-bold sm:text-4xl">
          {t(
            "Dịch Vụ Thiết Kế & Lập Trình Theo Yêu Cầu",
            "Custom Engineering & Studio Services"
          )}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#9A96A6] sm:text-base">
          {t(
            "Cần tính năng độc quyền mà không server nào có? Làm việc trực tiếp cùng đội ngũ lập trình viên FiveM, Minecraft, Discord Bot và Website của ANGELOFBKM STUDIO với tiến độ rõ ràng và bảo hành tận tâm.",
            "Need exclusive features nobody else has? Work directly with ANGELOFBKM STUDIO engineers for FiveM, Minecraft, Discord Bots and full-stack Websites."
          )}
        </p>
      </section>

      <RevealIn className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {serviceTracks.map((track) => (
          <Link
            key={track.title}
            href={track.href}
            className="vault-card group flex flex-col justify-between rounded-2xl p-6"
          >
            <div>
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E11D48]/15 text-[#FF1E42] ring-1 ring-[#E11D48]/30">
                  <track.icon className="h-5 w-5" />
                </div>
                <span className="rounded-lg bg-[#0E0C12] px-2.5 py-1 text-xs font-semibold text-[#FDA4AF]">
                  {track.priceLabel}
                </span>
              </div>
              <h2 className="mt-4 font-display text-lg font-bold text-white group-hover:text-[#FDA4AF]">
                {track.title}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#9A96A6]">
                {track.desc}
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#FDA4AF] group-hover:text-white">
              {t("Xem chi tiết dịch vụ", "View service details")}
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        ))}
      </RevealIn>

      {serviceProducts.length > 0 && (
        <RevealIn className="mt-16">
          <h2 className="text-chrome font-display text-2xl font-bold">
            {t("Các Gói Dịch Vụ Nổi Bật", "Featured Service Packages")}
          </h2>
          <p className="mt-1 text-sm text-[#9A96A6]">
            {t(
              "Các gói tiêu chuẩn bạn có thể đặt nhanh hoặc yêu cầu tùy chỉnh thêm.",
              "Ready-to-book packages you can order directly or tailor to your server."
            )}
          </p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {serviceProducts.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        </RevealIn>
      )}

      <ScrollScaleCard>
        <section
          id="request-quote"
          className="mt-16 grid gap-8 rounded-3xl border border-white/[0.08] bg-[#0E0C12] p-6 sm:p-10 lg:grid-cols-12"
        >
        <div className="lg:col-span-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#FF1E42]">
            {t("Đặt Hàng Theo Yêu Cầu", "Custom Commission")}
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold text-white">
            {t("Gửi Mô Tả Dự Án Của Bạn", "Describe Your Project")}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#9A96A6]">
            {t(
              "Chia sẻ nền tảng (FiveM / Minecraft / Discord / Web), tính năng mong muốn và thời gian dự kiến. Đội ngũ sẽ tư vấn giải pháp và báo giá minh bạch nhất.",
              "Share your platform (FiveM / Minecraft / Discord / Web), target features, and timeline. Our team will send a transparent quote."
            )}
          </p>
          <div className="mt-6 rounded-2xl border border-[#E11D48]/30 bg-[#E11D48]/[0.08] p-4">
            <p className="text-xs font-bold text-white">
              {t(
                "Muốn trao đổi trực tiếp nhanh hơn?",
                "Prefer live chat with engineers?"
              )}
            </p>
            <p className="mt-1 text-xs text-[#B8B4C4]">
              {t(
                "Mở ngay Ticket trên Discord để gửi ảnh mẫu và nói chuyện trực tiếp với kỹ thuật viên.",
                "Open a Discord Ticket to share mockups and chat directly with our studio developers."
              )}
            </p>
            <a
              href={siteConfig.discordTicketUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-crimson-glow mt-3 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              {t("Mở Ticket Đặt Làm Riêng", "Open Commission Ticket")}
            </a>
          </div>
        </div>
        <div className="lg:col-span-7">
          <ServiceRequestForm />
        </div>
      </section>
      </ScrollScaleCard>
    </div>
  );
}
