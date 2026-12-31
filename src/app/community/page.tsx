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
  CrimsonAmbientBackdrop,
  StudioTiltCard,
} from "@/components/ui/StudioEffects";

export const metadata: Metadata = {
  title: "Cộng Đồng Discord — Thông Báo & Nhật Ký Cập Nhật",
  description:
    "Tham gia cộng đồng Discord chính thức của ANGELOFBKM STUDIO để nhận thông báo sản phẩm mới, changelog và hỗ trợ kỹ thuật 24/7.",
};

const ANNOUNCEMENTS = [
  {
    date: "Tháng 12, 2026",
    tag: "Ra Mắt Hệ Thống",
    title: "Website ANGELOFBKM STUDIO & Đồng Bộ 7 Phòng Gian Hàng Discord",
    body: "Website chính thức đã kết nối trực tiếp với Bot quản lý ANGELOFBKM STUDIO: đồng bộ 7 phòng Gian Hàng (Launcher, Script, Maps, UI Launcher, Minecraft Modpack, Cày Thuê, Discord Bot), hỗ trợ thanh toán VietQR tự động và hóa đơn điện tử.",
  },
  {
    date: "Tháng 12, 2026",
    tag: "Cập Nhật FiveM",
    title: "Tối Ưu Hệ Thống Launcher & Script QBOX / QBCore / ESX",
    body: "Cải thiện hiệu năng resmon xuống 0.01ms, bổ sung giao diện NUI tối màu đồng bộ thương hiệu và tích hợp Webhook log Discord theo thời gian thực.",
  },
  {
    date: "Tháng 12, 2026",
    tag: "Minecraft Modpack",
    title: "Cập Nhật Gói Modpack RPG & Cấu Hình Server Java 21",
    body: "Tối ưu FPS cho máy cấu hình tầm trung, cân bằng hệ thống Boss và đồng bộ sẵn kết nối DiscordSRV.",
  },
];

const CHANNELS = [
  {
    name: "#thông-báo",
    desc: "Cập nhật sản phẩm mới, mã khuyến mãi sự kiện và thông báo bảo trì hệ thống.",
    icon: Megaphone,
  },
  {
    name: "#gian-hàng-studio",
    desc: "7 phòng trưng bày đầy đủ: Launcher, Script, Maps, UI Launcher, Minecraft Modpack, Cày Thuê & Discord Bot.",
    icon: Sparkles,
  },
  {
    name: "#mở-ticket-vip",
    desc: "Mua hàng, báo giá nhanh, thanh toán VietQR tự động, hỗ trợ kỹ thuật và bảo hành.",
    icon: Ticket,
  },
  {
    name: "#dev-showcase",
    desc: "Xem trước demo sản phẩm sắp ra mắt và trao đổi trực tiếp với đội ngũ kỹ thuật.",
    icon: Code2,
  },
];

export default async function CommunityPage() {
  const siteConfig = await getPublicSiteConfig();

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <section className="relative overflow-hidden rounded-3xl border border-[#E11D48]/40 bg-[#0E0C12] p-8 sm:p-10">
        <div className="absolute inset-0">
          <Image
            src="/branding/hero-banner.webp"
            alt="Ảnh nền cộng đồng ANGELOFBKM STUDIO"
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
              Cộng Đồng ANGELOFBKM STUDIO
            </span>
            <h1 className="text-chrome mt-4 font-display text-3xl font-bold sm:text-4xl">
              Kết Nối Trực Tiếp Cùng Đội Ngũ &amp; Cộng Đồng Discord
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#B8B4C4]">
              Tham gia Server Discord chính thức để cập nhật sản phẩm sớm nhất,
              mở kênh khách hàng VIP, đặt thiết kế theo yêu cầu và nhận hỗ trợ
              kỹ thuật 24/7.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={siteConfig.discordInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-crimson-glow inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white"
              >
                <MessageSquare className="h-4 w-4" />
                Tham Gia Discord Ngay
                <ArrowUpRight className="h-4 w-4" />
              </a>
              <Link
                href="/support"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#141118] px-5 py-3 text-sm font-semibold text-white transition hover:border-[#E11D48]"
              >
                Trung Tâm Hỗ Trợ
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <StudioTiltCard className="p-5" glowIntensity="subtle">
              <div className="flex items-center gap-3">
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl ring-1 ring-[#E11D48]/60 shadow-[0_0_20px_rgba(225,29,72,0.4)]">
                  <Image
                    src="/branding/logo.png"
                    alt="Logo ANGELOFBKM STUDIO"
                    fill
                    sizes="48px"
                    className="object-cover"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FDA4AF]">
                    <ShieldCheck className="h-4 w-4 text-[#FF1E42]" />
                    Đồng Bộ Role Khách Hàng VIP
                  </div>
                  <p className="text-[11px] font-semibold text-[#9A96A6]">
                    DREAM • CREATE • GROW
                  </p>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[#B8B4C4]">
                Liên kết tài khoản Discord trong{" "}
                <Link href="/dashboard" className="text-white underline">
                  Trang Tài Khoản
                </Link>
                . Khi hoàn tất mua hàng, hệ thống tự động cấp Role Khách Hàng và
                mở khóa các kênh tải bản cập nhật riêng tư.
              </p>
            </StudioTiltCard>
          </div>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-chrome font-display text-2xl font-bold">
          Các Kênh Quan Trọng Trên Discord
        </h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {CHANNELS.map((ch) => (
            <div
              key={ch.name}
              className="vault-card rounded-2xl p-5"
            >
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
      </section>

      <section className="mt-16">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-[#FF1E42]" />
          <h2 className="text-chrome font-display text-2xl font-bold">
            Thông Báo &amp; Cập Nhật Studio
          </h2>
        </div>

        <div className="mt-6 space-y-4">
          {ANNOUNCEMENTS.map((item) => (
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
      </section>
    </div>
  );
}
