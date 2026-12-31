import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Crown,
  Gift,
  MessageSquare,
  ShieldCheck,
  Ticket,
} from "lucide-react";
import {
  getProducts,
  getPublicSiteConfig,
} from "@/lib/data/marketplace";
import { ProductCard } from "@/components/marketplace/ProductCard";
import {
  CrimsonAmbientBackdrop,
  StudioTiltCard,
} from "@/components/ui/StudioEffects";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Discord Store — Sản Phẩm Độc Quyền & Thanh Toán Ticket",
  description:
    "Khám phá sản phẩm độc quyền Discord, Discord Bot quản lý Store, ưu đãi thành viên VIP và quy trình mua hàng qua Ticket ANGELOFBKM STUDIO.",
};

export default async function DiscordStorePage() {
  const [allProducts, siteConfig] = await Promise.all([
    getProducts({ sort: "popular" }),
    getPublicSiteConfig(),
  ]);

  const discordExclusives = allProducts.filter(
    (p) => p.marketplace === "DISCORD_STORE" || p.isDiscordExclusive
  );
  const specialOffers = allProducts.filter((p) => p.discountPercent >= 25);
  const freeCommunityDrops = allProducts.filter((p) => p.isFree);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Banner Discord Store */}
      <section className="relative overflow-hidden rounded-3xl border border-[#E11D48]/40 bg-[#0E0C12] p-8 sm:p-10">
        <div className="vault-grid-bg pointer-events-none absolute inset-0 opacity-50" />
        <CrimsonAmbientBackdrop />
        <div className="relative grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E11D48]/45 bg-[#E11D48]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FECDD3]">
              <Crown className="h-3.5 w-3.5 text-[#FF1E42]" />
              ANGELOFBKM STUDIO • Discord Store
            </span>
            <h1 className="text-chrome mt-4 font-display text-3xl font-bold sm:text-4xl">
              Gian Hàng Discord Độc Quyền &amp; Ticket VIP 24/24
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#B8B4C4]">
              Sở hữu các gói tài nguyên độc quyền trên Discord, đồng bộ Role
              Khách Hàng tự động, thanh toán VietQR qua Ticket VIP và nhận hỗ
              trợ kỹ thuật ưu tiên từ đội ngũ ANGELOFBKM STUDIO.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={siteConfig.discordTicketUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-crimson-glow inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white"
              >
                <Ticket className="h-4 w-4" />
                Mở Ticket Mua Hàng
                <ArrowUpRight className="h-4 w-4" />
              </a>
              <a
                href={siteConfig.discordInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#141118] px-5 py-3 text-sm font-semibold text-white transition hover:border-[#E11D48]"
              >
                <MessageSquare className="h-4 w-4 text-[#FF1E42]" />
                Vào Cộng Đồng Discord
              </a>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-6">
            <StudioTiltCard className="p-1.5" glowIntensity="strong">
              <div className="relative aspect-[16/8] w-full overflow-hidden rounded-xl bg-[#060609]">
                <Image
                  src="/branding/ticket-banner.png"
                  alt="Thẻ VIP Ticket ANGELOFBKM STUDIO"
                  fill
                  sizes="(max-width: 1024px) 100vw, 48vw"
                  className="object-cover"
                />
              </div>
            </StudioTiltCard>

            <div className="rounded-2xl border border-white/10 bg-[#060609]/85 p-5 backdrop-blur-md">
              <h2 className="flex items-center gap-2 font-display text-sm font-bold text-white">
                <Bot className="h-4 w-4 text-[#FF1E42]" />
                Hướng Dẫn Mua Hàng Qua Discord Ticket
              </h2>
              <ol className="mt-3 space-y-2 text-xs text-[#B8B4C4]">
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E11D48]/20 font-bold text-[#FDA4AF]">
                    1
                  </span>
                  Liên kết Discord tại{" "}
                  <Link href="/dashboard" className="text-[#FDA4AF] underline">
                    Trang Tài Khoản
                  </Link>{" "}
                  hoặc chọn sản phẩm trực tiếp trong kênh Ticket Mua Hàng.
                </li>
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E11D48]/20 font-bold text-[#FDA4AF]">
                    2
                  </span>
                  Nhận mã đơn hàng riêng{" "}
                  <code className="text-white">AOBKM-YYYYMMDD</code> và mã
                  VietQR chuyển khoản tự động.
                </li>
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E11D48]/20 font-bold text-[#FDA4AF]">
                    3
                  </span>
                  Hệ thống tự xác nhận giao dịch, xuất hóa đơn điện tử, bàn giao
                  sản phẩm &amp; cấp Role Customer VIP.
                </li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* Sản phẩm độc quyền Discord */}
      <section className="mt-14">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#FF1E42]">
            Dành Riêng Cho Thành Viên
          </p>
          <h2 className="text-chrome mt-1 font-display text-2xl font-bold">
            Sản Phẩm Độc Quyền Discord
          </h2>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {discordExclusives.map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} />
          ))}
        </div>
      </section>

      {/* Ưu đãi đặc biệt */}
      <section className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#FF1E42]">
              Khuyến Mãi Có Hạn
            </p>
            <h2 className="text-chrome mt-1 font-display text-2xl font-bold">
              Ưu Đãi &amp; Mã Giảm Giá
            </h2>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#E11D48]/35 bg-[#E11D48]/10 px-3.5 py-2 text-xs text-[#FDA4AF]">
            <Gift className="h-4 w-4" />
            Nhập mã <strong className="text-white">DISCORD10</strong> để nhận ưu
            đãi thành viên Discord
          </div>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {specialOffers.slice(0, 4).map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} />
          ))}
        </div>
      </section>

      {/* Quà tặng miễn phí */}
      {freeCommunityDrops.length > 0 && (
        <section className="mt-16">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Tài Nguyên Cộng Đồng
            </p>
            <h2 className="text-chrome mt-1 font-display text-2xl font-bold">
              Công Cụ &amp; Quà Tặng Miễn Phí
            </h2>
          </div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {freeCommunityDrops.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        </section>
      )}

      {/* Cam kết bảo mật */}
      <section className="mt-16 grid gap-5 md:grid-cols-3">
        {[
          {
            icon: ShieldCheck,
            title: "Xác Minh Giao Dịch Chuẩn Xác",
            desc: "Hóa đơn & quyền tải file chỉ mở khóa sau khi hệ thống đối soát chuyển khoản hợp lệ phía máy chủ.",
          },
          {
            icon: CheckCircle2,
            title: "Thông Báo Hóa Đơn Tự Động",
            desc: "Nhận ngay thẻ hóa đơn điện tử kèm ảnh xác nhận và tích điểm bảng xếp hạng chi tiêu tháng (!top).",
          },
          {
            icon: Ticket,
            title: "Hỗ Trợ Bàn Giao 24/24",
            desc: "Đội ngũ Staff & Kỹ thuật viên luôn túc trực trong Discord Ticket để cài đặt và bảo hành sản phẩm.",
          },
        ].map((box) => (
          <div
            key={box.title}
            className="rounded-2xl border border-white/[0.07] bg-[#0E0C12] p-5"
          >
            <box.icon className="h-5 w-5 text-[#FF1E42]" />
            <h3 className="mt-3 font-display text-base font-bold text-white">
              {box.title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#9A96A6]">
              {box.desc}
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}
