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

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Dịch Vụ Thiết Kế & Lập Trình Game Theo Yêu Cầu",
  description:
    "Nhận làm Launcher FiveM, UI Launcher, Script FiveM, Server Minecraft, Discord Bot quản lý Store & dịch vụ Cày Thuê theo yêu cầu tại ANGELOFBKM STUDIO.",
};

const SERVICE_TRACKS = [
  {
    icon: Server,
    title: "Thiết Kế Server FiveM Trọn Gói",
    desc: "Xây dựng hoàn chỉnh server QBOX / QBCore / ESX, hệ thống kinh tế, giao diện NUI tối màu, bảo mật & triển khai VPS.",
    href: "/product/custom-fivem-server-development-service",
    priceLabel: "Liên hệ báo giá",
  },
  {
    icon: Code2,
    title: "Code Script & Launcher FiveM Riêng",
    desc: "Lập trình tính năng độc quyền bằng Lua, TypeScript, React NUI & Launcher chống cheat theo thương hiệu server của bạn.",
    href: "/product/custom-fivem-script-engineering",
    priceLabel: "Liên hệ báo giá",
  },
  {
    icon: Blocks,
    title: "Setup Server & Modpack Minecraft",
    desc: "Cấu hình Paper / Purpur / Velocity, Modpack RPG tối ưu FPS, hệ thống menu, nhiệm vụ & đồng bộ DiscordSRV.",
    href: "/product/celestial-smp-network-server-setup",
    priceLabel: "Liên hệ báo giá",
  },
  {
    icon: Wrench,
    title: "Thiết Kế UI Launcher & Đồ Họa",
    desc: "Thiết kế giao diện UI Launcher, logo, banner Discord, tấm vé Ticket VIP đồng bộ nhận diện thương hiệu.",
    href: "/product/custom-minecraft-mod-plugin-development",
    priceLabel: "Liên hệ báo giá",
  },
  {
    icon: Gamepad2,
    title: "Dịch Vụ Cày Thuê Uy Tín",
    desc: "Cày cấp, vượt ải, săn đồ co-op trực tiếp nhanh chóng, an toàn tuyệt đối, không bao giờ hỏi mật khẩu.",
    href: "/roblox",
    priceLabel: "Giá cạnh tranh",
  },
  {
    icon: Cpu,
    title: "Code Discord Bot & Website Store",
    desc: "Phát triển Bot quản lý Store, Ticket tự động, thanh toán VietQR/SePay và Website gian hàng đồng bộ thời gian thực.",
    href: "#request-quote",
    priceLabel: "Báo giá riêng",
  },
];

export default async function ServicesPage() {
  const [serviceProducts, siteConfig] = await Promise.all([
    getProducts({ marketplace: "SERVICES" }),
    getPublicSiteConfig(),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <section className="rounded-3xl border border-[#E11D48]/30 bg-[#0E0C12] p-8 sm:p-10">
        <span className="inline-flex items-center rounded-full border border-[#E11D48]/35 bg-[#E11D48]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FDA4AF]">
          ANGELOFBKM STUDIO • Kỹ Thuật &amp; Thiết Kế
        </span>
        <h1 className="text-chrome mt-4 font-display text-3xl font-bold sm:text-4xl">
          Dịch Vụ Thiết Kế &amp; Lập Trình Theo Yêu Cầu
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#9A96A6] sm:text-base">
          Cần tính năng độc quyền mà không server nào có? Làm việc trực tiếp
          cùng đội ngũ lập trình viên FiveM, Minecraft, Discord Bot và Website
          của ANGELOFBKM STUDIO với tiến độ rõ ràng và bảo hành tận tâm.
        </p>
      </section>

      <section className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {SERVICE_TRACKS.map((track) => (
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
              Xem chi tiết dịch vụ
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        ))}
      </section>

      {serviceProducts.length > 0 && (
        <section className="mt-16">
          <h2 className="text-chrome font-display text-2xl font-bold">
            Các Gói Dịch Vụ Nổi Bật
          </h2>
          <p className="mt-1 text-sm text-[#9A96A6]">
            Các gói tiêu chuẩn bạn có thể đặt nhanh hoặc yêu cầu tùy chỉnh thêm.
          </p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {serviceProducts.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        </section>
      )}

      <section
        id="request-quote"
        className="mt-16 grid gap-8 rounded-3xl border border-white/[0.08] bg-[#0E0C12] p-6 sm:p-10 lg:grid-cols-12"
      >
        <div className="lg:col-span-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#FF1E42]">
            Đặt Hàng Theo Yêu Cầu
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold text-white">
            Gửi Mô Tả Dự Án Của Bạn
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#9A96A6]">
            Chia sẻ nền tảng (FiveM / Minecraft / Discord / Web), tính năng mong
            muốn và thời gian dự kiến. Đội ngũ sẽ tư vấn giải pháp và báo giá
            minh bạch nhất.
          </p>
          <div className="mt-6 rounded-2xl border border-[#E11D48]/30 bg-[#E11D48]/[0.08] p-4">
            <p className="text-xs font-bold text-white">
              Muốn trao đổi trực tiếp nhanh hơn?
            </p>
            <p className="mt-1 text-xs text-[#B8B4C4]">
              Mở ngay Ticket trên Discord để gửi ảnh mẫu và nói chuyện trực tiếp
              với kỹ thuật viên.
            </p>
            <a
              href={siteConfig.discordTicketUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-crimson-glow mt-3 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Mở Ticket Đặt Làm Riêng
            </a>
          </div>
        </div>
        <div className="lg:col-span-7">
          <ServiceRequestForm />
        </div>
      </section>
    </div>
  );
}
