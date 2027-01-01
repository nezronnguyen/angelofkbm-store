import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  Bell,
  Code2,
  Megaphone,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Ticket,
} from "lucide-react";
import { getPublicSiteConfig } from "@/lib/data/marketplace";
import {
  getDiscordGuildStats,
  getDiscordTeamMembers,
} from "@/lib/discord/studio";
import { DiscordTeamSection } from "@/components/community/DiscordTeamSection";
import {
  CrimsonAmbientBackdrop,
  RevealIn,
  ScrollScaleCard,
  StudioTiltCard,
} from "@/components/ui/StudioEffects";
import { tr } from "@/lib/i18n";
import { getServerPreferences } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cộng Đồng Discord | Community",
  description:
    "Tham gia cộng đồng Discord chính thức của ANGELOFBKM STUDIO để nhận thông báo sản phẩm mới, changelog và hỗ trợ kỹ thuật 24/7.",
};

export default async function CommunityPage() {
  const [siteConfig, prefs, teamMembers, guildStats] = await Promise.all([
    getPublicSiteConfig(),
    getServerPreferences(),
    getDiscordTeamMembers(),
    getDiscordGuildStats(),
  ]);
  const t = (vi: string, en: string) => tr(prefs.locale, vi, en);

  const announcements = [
    {
      date: t("Tháng 12, 2026", "Dec 2026"),
      tag: t("Ra Mắt Hệ Thống", "Platform Launch"),
      title: t(
        "Website ANGELOFBKM STUDIO & Đồng Bộ 7 Phòng Gian Hàng Discord",
        "ANGELOFBKM STUDIO Storefront & 7-Room Discord Sync"
      ),
      body: t(
        "Website chính thức đã kết nối trực tiếp với Bot quản lý ANGELOFBKM STUDIO: đồng bộ 7 phòng Gian Hàng (Launcher, Script, Maps, UI Launcher, Minecraft Modpack, Cày Thuê, Discord Bot), hỗ trợ thanh toán VietQR tự động và hóa đơn điện tử.",
        "Our official web store now syncs live with the ANGELOFBKM STUDIO Discord Bot across all 7 storefront rooms with automated VietQR billing and digital invoices."
      ),
    },
    {
      date: t("Tháng 12, 2026", "Dec 2026"),
      tag: t("Cập Nhật FiveM", "FiveM Update"),
      title: t(
        "Tối Ưu Hệ Thống Launcher & Script QBOX / QBCore / ESX",
        "QBOX / QBCore / ESX Launcher & 0.01ms Script Optimization"
      ),
      body: t(
        "Cải thiện hiệu năng resmon xuống 0.01ms, bổ sung giao diện NUI tối màu đồng bộ thương hiệu và tích hợp Webhook log Discord theo thời gian thực.",
        "Lowered idle resmon to 0.01ms, refreshed dark studio NUI themes, and added real-time Discord webhook logging."
      ),
    },
    {
      date: t("Tháng 12, 2026", "Dec 2026"),
      tag: "Minecraft Modpack",
      title: t(
        "Cập Nhật Gói Modpack RPG & Cấu Hình Server Java 21",
        "Java 21 RPG Modpack & SMP Server Configuration Refresh"
      ),
      body: t(
        "Tối ưu FPS cho máy cấu hình tầm trung, cân bằng hệ thống Boss và đồng bộ sẵn kết nối DiscordSRV.",
        "Improved FPS on mid-range rigs, rebalanced boss progression, and pre-configured DiscordSRV sync."
      ),
    },
  ];

  const channels = [
    {
      name: t("#thông-báo", "#announcements"),
      desc: t(
        "Cập nhật sản phẩm mới, mã khuyến mãi sự kiện và thông báo bảo trì hệ thống.",
        "New product drops, event discount codes, and maintenance schedules."
      ),
      icon: Megaphone,
    },
    {
      name: t("#gian-hàng-studio", "#storefront-rooms"),
      desc: t(
        "7 phòng trưng bày đầy đủ: Launcher, Script, Maps, UI Launcher, Minecraft Modpack, Cày Thuê & Discord Bot.",
        "All 7 live showcase rooms: Launchers, Scripts, Maps, UI, Minecraft Modpacks, Boosting & Discord Bots."
      ),
      icon: Sparkles,
    },
    {
      name: t("#mở-ticket-vip", "#vip-tickets"),
      desc: t(
        "Mua hàng, báo giá nhanh, thanh toán VietQR tự động, hỗ trợ kỹ thuật và bảo hành.",
        "Purchases, rapid staff quotes, automated VietQR billing, tech support & warranty."
      ),
      icon: Ticket,
    },
    {
      name: "#dev-showcase",
      desc: t(
        "Xem trước demo sản phẩm sắp ra mắt và trao đổi trực tiếp với đội ngũ kỹ thuật.",
        "Preview upcoming builds and chat directly with our studio engineers."
      ),
      icon: Code2,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <ScrollScaleCard>
        <section className="relative overflow-hidden rounded-3xl border border-[#E11D48]/40 bg-[#0E0C12] p-8 sm:p-10">
        <div className="absolute inset-0">
          <Image
            src="/branding/hero-banner.webp"
            alt="ANGELOFBKM STUDIO Community"
            fill
            sizes="100vw"
            className="object-cover opacity-20 blur-[1px]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0E0C12] via-[#0E0C12]/90 to-[#0E0C12]/70" />
        </div>
        <CrimsonAmbientBackdrop />
        <div className="relative grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E11D48]/45 bg-[#E11D48]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FECDD3]">
              <MessageSquare className="h-3.5 w-3.5 text-[#FF1E42]" />
              {t("Cộng Đồng ANGELOFBKM STUDIO", "ANGELOFBKM STUDIO Community")}
            </span>
            <h1 className="text-chrome mt-4 font-display text-3xl font-bold sm:text-4xl">
              {t(
                "Kết Nối Trực Tiếp Cùng Đội Ngũ & Cộng Đồng Discord",
                "Connect Directly With Our Team & Discord Community"
              )}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#B8B4C4]">
              {t(
                "Tham gia Server Discord chính thức để cập nhật sản phẩm sớm nhất, mở kênh khách hàng VIP, đặt thiết kế theo yêu cầu và nhận hỗ trợ kỹ thuật 24/7.",
                "Join our official Discord server for early release drops, VIP customer channels, custom commissions, and 24/7 technical help."
              )}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={siteConfig.discordInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-crimson-glow inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white"
              >
                <MessageSquare className="h-4 w-4" />
                {t("Tham Gia Discord Ngay", "Join Discord Now")}
                <ArrowUpRight className="h-4 w-4" />
              </a>
              <Link
                href="/support"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#141118] px-5 py-3 text-sm font-semibold text-white transition hover:border-[#E11D48]"
              >
                {t("Trung Tâm Hỗ Trợ", "Support Center")}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <StudioTiltCard className="p-5" glowIntensity="subtle">
              <div className="flex items-center gap-3">
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl ring-1 ring-[#E11D48]/60 shadow-[0_0_20px_rgba(225,29,72,0.4)]">
                  <Image
                    src="/branding/logo.png"
                    alt="ANGELOFBKM STUDIO Logo"
                    fill
                    sizes="48px"
                    className="object-cover"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FDA4AF]">
                    <ShieldCheck className="h-4 w-4 text-[#FF1E42]" />
                    {t("Đồng Bộ Role Khách Hàng VIP", "VIP Customer Role Sync")}
                  </div>
                  <p className="text-[11px] font-semibold text-[#9A96A6]">
                    DREAM • CREATE • GROW
                  </p>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[#B8B4C4]">
                {t("Liên kết tài khoản Discord trong ", "Link your Discord account in ")}{" "}
                <Link href="/dashboard" className="text-white underline">
                  {t("Trang Tài Khoản", "User Dashboard")}
                </Link>
                {t(
                  ". Khi hoàn tất mua hàng, hệ thống tự động cấp Role Khách Hàng và mở khóa các kênh tải bản cập nhật riêng tư.",
                  ". Verified purchases automatically grant your VIP Customer Role and private update channels."
                )}
              </p>
            </StudioTiltCard>
          </div>
        </div>
      </section>
      </ScrollScaleCard>

      <div className="-mx-4 sm:-mx-6 lg:-mx-8">
        <DiscordTeamSection
          members={teamMembers}
          guildStats={guildStats}
          discordInviteUrl={siteConfig.discordInviteUrl}
        />
      </div>

      <RevealIn className="mt-14">
        <h2 className="text-chrome font-display text-2xl font-bold">
          {t("Các Kênh Quan Trọng Trên Discord", "Key Discord Channels")}
        </h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {channels.map((ch) => (
            <div key={ch.name} className="vault-card rounded-2xl p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E11D48]/15 text-[#FF1E42]">
                <ch.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-bold text-white">
                {ch.name}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9A96A6]">
                {ch.desc}
              </p>
            </div>
          ))}
        </div>
      </RevealIn>

      <RevealIn className="mt-16">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-[#FF1E42]" />
          <h2 className="text-chrome font-display text-2xl font-bold">
            {t("Thông Báo & Cập Nhật Studio", "Studio Announcements & Updates")}
          </h2>
        </div>

        <div className="mt-6 space-y-4">
          {announcements.map((item) => (
            <article
              key={item.title}
              className="rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-6"
            >
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="rounded-md bg-[#E11D48]/15 px-2.5 py-0.5 font-semibold text-[#FDA4AF]">
                  {item.tag}
                </span>
                <span className="text-[#9A96A6]">{item.date}</span>
              </div>
              <h3 className="mt-3 font-display text-lg font-bold text-white">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#9A96A6]">
                {item.body}
              </p>
            </article>
          ))}
        </div>
      </RevealIn>
    </div>
  );
}
