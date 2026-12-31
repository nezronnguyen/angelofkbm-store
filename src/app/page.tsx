import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Blocks,
  Code2,
  Cpu,
  Crown,
  Gamepad2,
  Layers,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket,
  Zap,
} from "lucide-react";
import {
  getFeaturedReviews,
  getProducts,
  getPublicSiteConfig,
} from "@/lib/data/marketplace";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { BrandLogo } from "@/components/ui/BrandLogo";
import {
  CrimsonAmbientBackdrop,
  RevealIn,
  StudioTiltCard,
} from "@/components/ui/StudioEffects";
import { formatDate, formatPrice } from "@/lib/utils";

export const revalidate = 60;

const FEATURED_CATEGORIES = [
  {
    name: "Tài Nguyên FiveM",
    href: "/fivem",
    description:
      "Launcher độc quyền, Scripts tối ưu 0.01ms, Maps/MLO, UI Launcher, Xe, EUP & Anticheat.",
    tag: "LAUNCHER • SCRIPT • MAPS • UI",
    image: "/images/prod-fivem-mdt.jpg",
    icon: Code2,
  },
  {
    name: "Minecraft Modpack",
    href: "/minecraft",
    description:
      "Modpack RPG, Plugin Paper/Spigot, Shaders, Map Sảnh & Gói Setup Server hoàn chỉnh.",
    tag: "MODPACK • FABRIC • PAPER",
    image: "/images/prod-mc-modpack.jpg",
    icon: Blocks,
  },
  {
    name: "Dịch Vụ Cày Thuê",
    href: "/roblox",
    description:
      "Cày cấp, vượt ải, săn đồ co-op trực tiếp tốc độ cao — an toàn 100%, không cần mật khẩu.",
    tag: "CÀY THUÊ • CO-OP AN TOÀN",
    image: "/images/prod-roblox-boost.jpg",
    icon: Gamepad2,
  },
  {
    name: "Discord Store & Bot",
    href: "/discord-store",
    description:
      "Discord Bot quản lý Store, Ticket tự động, thanh toán VietQR & gói ưu đãi thành viên VIP.",
    tag: "DISCORD BOT • VIP TICKET",
    image: "/images/prod-discord-vault.jpg",
    icon: Crown,
  },
];

export default async function HomePage() {
  const [allProducts, reviews, siteConfig] = await Promise.all([
    getProducts({ sort: "newest" }),
    getFeaturedReviews(6),
    getPublicSiteConfig(),
  ]);

  const trendingProducts = allProducts
    .filter((p) => p.isTrending)
    .slice(0, 4);
  const latestProducts = allProducts.slice(0, 4);
  const popularServices = allProducts
    .filter((p) => p.marketplace === "SERVICES" || p.marketplace === "ROBLOX")
    .slice(0, 3);

  return (
    <div className="pb-14">
      {/* ================= HERO CHÍNH ANGELOFBKM STUDIO ================= */}
      <section className="relative overflow-hidden border-b border-white/[0.08]">
        <div className="absolute inset-0">
          <Image
            src="/branding/hero-banner.webp"
            alt="Ảnh nền ANGELOFBKM STUDIO"
            fill
            priority
            sizes="100vw"
            className="scale-105 object-cover object-center opacity-35 blur-[2px]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#060609] via-[#060609]/92 to-[#060609]/70" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#060609] via-transparent to-[#060609]/60" />
          <div className="vault-grid-bg pointer-events-none absolute inset-0 opacity-45" />
          <CrimsonAmbientBackdrop />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Nội dung bên trái */}
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-3 rounded-2xl border border-[#E11D48]/35 bg-[#0E0C12]/85 px-3.5 py-2 shadow-[0_0_24px_rgba(225,29,72,0.18)] backdrop-blur-md">
                <BrandLogo compact asLink={false} />
                <div className="h-5 w-px bg-white/15" />
                <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-[#FDA4AF]">
                  <span className="crimson-live-dot h-2 w-2 rounded-full bg-[#FF1E42]" />
                  DREAM • CREATE • GROW
                </span>
              </div>

              <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.12] tracking-tight sm:text-5xl lg:text-[52px]">
                <span className="text-chrome">Hệ Thống Gian Hàng</span>{" "}
                <span className="text-crimson-gradient">
                  AngelOfBKM Studio
                </span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#B8B4C4] sm:text-lg">
                Khám phá kho{" "}
                <span className="font-semibold text-white">
                  Launcher FiveM, Scripts, Maps/MLO, UI Launcher
                </span>
                ,{" "}
                <span className="font-semibold text-white">
                  Minecraft Modpack
                </span>
                ,{" "}
                <span className="font-semibold text-white">Discord Bot</span> và{" "}
                <span className="font-semibold text-white">
                  Dịch vụ Cày Thuê
                </span>{" "}
                chuyên nghiệp — đồng bộ trực tiếp với Server Discord{" "}
                <span className="font-semibold text-[#FDA4AF]">
                  ANGELOFBKM STUDIO
                </span>
                .
              </p>

              {/* Nút hành động chính */}
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/store"
                  className="btn-crimson-glow inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold text-white"
                >
                  Khám Phá Gian Hàng
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href={siteConfig.discordInviteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E11D48]/40 bg-[#0E0C12]/85 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:border-[#FF1E42] hover:bg-[#141118] hover:shadow-[0_0_24px_rgba(225,29,72,0.28)]"
                >
                  <MessageSquare className="h-4 w-4 text-[#FF1E42]" />
                  Tham Gia Discord
                  <ArrowUpRight className="h-4 w-4 text-[#9A96A6]" />
                </a>
              </div>

              {/* 3 cam kết chất lượng */}
              <div className="mt-9 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  {
                    icon: ShieldCheck,
                    title: "Hỗ Trợ 24/24",
                    desc: "VietQR tự động & xuất hóa đơn tức thì",
                  },
                  {
                    icon: Layers,
                    title: "Đa Hệ Sinh Thái",
                    desc: "FiveM, Minecraft, Discord Bot & UI",
                  },
                  {
                    icon: Ticket,
                    title: "Đồng Bộ Ticket VIP",
                    desc: "Chọn mua nhanh & cấp Role tự động",
                  },
                ].map((pill) => (
                  <div
                    key={pill.title}
                    className="group flex items-start gap-2.5 rounded-xl border border-white/[0.08] bg-[#0E0C12]/80 px-3.5 py-3 backdrop-blur-md transition hover:border-[#E11D48]/45"
                  >
                    <pill.icon className="mt-0.5 h-4 w-4 shrink-0 text-[#FF1E42] transition group-hover:scale-110" />
                    <div>
                      <p className="text-xs font-bold text-white">
                        {pill.title}
                      </p>
                      <p className="text-[11px] text-[#9A96A6]">{pill.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Banner thương hiệu 3D bên phải */}
            <div className="lg:col-span-6">
              <StudioTiltCard className="p-2" glowIntensity="strong">
                <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-[#060609]">
                  <Image
                    src="/branding/hero-banner.webp"
                    alt="Banner chính thức ANGELOFBKM STUDIO"
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060609]/65 via-transparent to-transparent" />
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#0A080E]/90 px-4 py-2.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <div className="relative h-6 w-6 overflow-hidden rounded-lg ring-1 ring-[#E11D48]/60">
                      <Image
                        src="/branding/logo.png"
                        alt="Biểu tượng AngelOfBKM"
                        fill
                        sizes="24px"
                        className="object-cover"
                      />
                    </div>
                    <span className="font-display font-bold tracking-wider text-white">
                      ANGELOFBKM STUDIO
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-semibold">
                    <span className="inline-flex items-center gap-1.5 text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      SERVICES 24/24
                    </span>
                    <span className="text-white/20">•</span>
                    <span className="text-[#FDA4AF]">EST. 2026</span>
                  </div>
                </div>
              </StudioTiltCard>
            </div>
          </div>
        </div>
      </section>

      {/* ================= DANH MỤC GIAN HÀNG ================= */}
      <RevealIn className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#FF1E42]">
              Hệ Sinh Thái Sản Phẩm
            </p>
            <h2 className="text-chrome mt-1 font-display text-2xl font-bold sm:text-3xl">
              Danh Mục Gian Hàng Nổi Bật
            </h2>
          </div>
          <Link
            href="/store"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FDA4AF] transition hover:text-white"
          >
            Xem toàn bộ gian hàng
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURED_CATEGORIES.map((cat) => (
            <Link
              key={cat.name}
              href={cat.href}
              className="vault-card group relative overflow-hidden rounded-2xl p-5"
            >
              <div className="relative mb-4 aspect-[16/9] w-full overflow-hidden rounded-xl bg-[#060609]">
                <Image
                  src={cat.image}
                  alt={cat.name}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#141118] via-transparent to-black/30" />
                <div className="absolute left-3 top-3 flex h-9 w-9 items-center justify-center rounded-xl border border-[#E11D48]/35 bg-[#060609]/85 text-[#FF1E42] shadow-[0_0_16px_rgba(225,29,72,0.3)] backdrop-blur-md">
                  <cat.icon className="h-4 w-4" />
                </div>
              </div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF1E42]">
                {cat.tag}
              </p>
              <h3 className="mt-1 font-display text-lg font-bold text-white transition group-hover:text-[#FDA4AF]">
                {cat.name}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9A96A6]">
                {cat.description}
              </p>
            </Link>
          ))}
        </div>
      </RevealIn>

      {/* ================= SẢN PHẨM BÁN CHẠY ================= */}
      <RevealIn className="mx-auto mt-20 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.22em] text-[#FF1E42]">
              <Zap className="h-3.5 w-3.5" />
              Được Quan Tâm Nhất
            </p>
            <h2 className="text-chrome mt-1 font-display text-2xl font-bold sm:text-3xl">
              Sản Phẩm Thịnh Hành
            </h2>
          </div>
          <Link
            href="/store"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0E0C12] px-4 py-2 text-xs font-semibold text-white transition hover:border-[#E11D48]/60 hover:shadow-[0_0_20px_rgba(225,29,72,0.2)]"
          >
            Xem Tất Cả
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {trendingProducts.map((product, i) => (
            <ProductCard key={product.id} product={product} index={i} />
          ))}
        </div>
      </RevealIn>

      {/* ================= MỚI RA MẮT ================= */}
      <RevealIn className="mx-auto mt-20 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.22em] text-[#F43F5E]">
              <Sparkles className="h-3.5 w-3.5" />
              Cập Nhật Mới Nhất
            </p>
            <h2 className="text-chrome mt-1 font-display text-2xl font-bold sm:text-3xl">
              Sản Phẩm Mới Ra Mắt
            </h2>
          </div>
          <div className="flex gap-2">
            <Link
              href="/fivem"
              className="rounded-lg border border-white/10 bg-[#0E0C12] px-3 py-1.5 text-xs font-medium text-[#9A96A6] transition hover:border-[#E11D48]/50 hover:text-white"
            >
              FiveM
            </Link>
            <Link
              href="/minecraft"
              className="rounded-lg border border-white/10 bg-[#0E0C12] px-3 py-1.5 text-xs font-medium text-[#9A96A6] transition hover:border-[#E11D48]/50 hover:text-white"
            >
              Minecraft
            </Link>
            <Link
              href="/discord-store"
              className="rounded-lg border border-white/10 bg-[#0E0C12] px-3 py-1.5 text-xs font-medium text-[#9A96A6] transition hover:border-[#E11D48]/50 hover:text-white"
            >
              Discord Store
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {latestProducts.map((product, i) => (
            <ProductCard key={product.id} product={product} index={i} />
          ))}
        </div>
      </RevealIn>

      {/* ================= DỊCH VỤ THIẾT KẾ & CÀY THUÊ ================= */}
      <RevealIn className="mx-auto mt-20 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-[#E11D48]/20 bg-[#0E0C12] p-6 sm:p-8 lg:p-10">
          <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[#E11D48]/12 blur-[100px]" />
          <div className="relative flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.22em] text-[#FF1E42]">
                <Cpu className="h-3.5 w-3.5" />
                Làm Theo Yêu Cầu Riêng
              </p>
              <h2 className="text-chrome mt-1 font-display text-2xl font-bold sm:text-3xl">
                Dịch Vụ Studio &amp; Cày Thuê Phổ Biến
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-[#9A96A6]">
                Từ thiết kế Launcher FiveM, UI riêng, Script QBOX/QBCore đến Bot
                Discord quản lý Store và dịch vụ cày thuê an toàn.
              </p>
            </div>
            <Link
              href="/services"
              className="btn-crimson-glow inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white"
            >
              Xem Tất Cả Dịch Vụ
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="relative mt-7 grid gap-5 md:grid-cols-3">
            {popularServices.map((svc) => (
              <Link
                key={svc.id}
                href={`/product/${svc.slug}`}
                className="vault-card group flex flex-col justify-between rounded-2xl p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-[#E11D48]/15 px-2.5 py-1 text-[11px] font-semibold text-[#FDA4AF] ring-1 ring-[#E11D48]/25">
                      {svc.categoryName}
                    </span>
                    <span className="text-xs text-[#9A96A6]">
                      {svc.estimatedDelivery || "Báo giá trực tiếp"}
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-lg font-bold text-white transition group-hover:text-[#FDA4AF]">
                    {svc.name}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#9A96A6]">
                    {svc.shortDescription}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-white/[0.06] pt-4">
                  <div>
                    <span className="text-[11px] text-[#9A96A6]">
                      Giá chỉ từ
                    </span>
                    <p className="font-display text-lg font-bold text-white">
                      {formatPrice(svc.priceCents, svc.isFree)}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#FDA4AF] group-hover:text-white">
                    Chi tiết
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </RevealIn>

      {/* ================= BANNER VIP DISCORD TICKET ================= */}
      <RevealIn className="mx-auto mt-20 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-[#E11D48]/40 bg-[#0E0C12] p-7 sm:p-10 lg:p-12">
          <div className="vault-grid-bg pointer-events-none absolute inset-0 opacity-50" />
          <CrimsonAmbientBackdrop />
          <div className="relative grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E11D48]/45 bg-[#E11D48]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FECDD3]">
                <Ticket className="h-3.5 w-3.5 text-[#FF1E42]" />
                Hệ Thống Ticket VIP Chính Thức
              </span>
              <h2 className="text-chrome mt-4 font-display text-2xl font-bold sm:text-3xl">
                Kết Nối Discord. Mở Ticket Mua Hàng, Thanh Toán VietQR &amp; Cấp
                Role Tự Động.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#B8B4C4]">
                Mọi sản phẩm trên{" "}
                <span className="font-semibold text-white">
                  ANGELOFBKM STUDIO
                </span>{" "}
                đều được đồng bộ trực tiếp với 7 phòng Gian Hàng trên Discord,
                hỗ trợ Staff báo giá 24/24, xuất hóa đơn tự động và tích điểm
                bảng xếp hạng khách VIP.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href={siteConfig.discordInviteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-crimson-glow inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold text-white"
                >
                  <MessageSquare className="h-4 w-4" />
                  Vào Server Discord
                </a>
                <Link
                  href="/discord-store"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#141118]/90 px-5 py-3.5 text-sm font-semibold text-white transition hover:border-[#E11D48] hover:bg-[#1C1722]"
                >
                  Xem Discord Store
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Tấm vé VIP Ticket chính chủ */}
            <div className="lg:col-span-6">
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
            </div>
          </div>
        </div>
      </RevealIn>

      {/* ================= ĐÁNH GIÁ KHÁCH HÀNG ================= */}
      <RevealIn className="mx-auto mt-20 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#FF1E42]">
            Phản Hồi Cộng Đồng
          </p>
          <h2 className="text-chrome mt-1 font-display text-2xl font-bold sm:text-3xl">
            Đánh Giá Từ Khách Hàng
          </h2>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="vault-card flex flex-col justify-between rounded-2xl p-5"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className={`h-3.5 w-3.5 ${
                          idx < rev.rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-white/15"
                        }`}
                      />
                    ))}
                  </div>
                  {rev.isVerifiedPurchase && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 ring-1 ring-emerald-500/20">
                      <BadgeCheck className="h-3 w-3" />
                      Đã mua hàng
                    </span>
                  )}
                </div>
                {rev.title && (
                  <h3 className="mt-3 font-display text-sm font-semibold text-white">
                    {rev.title}
                  </h3>
                )}
                <p className="mt-1.5 text-xs leading-relaxed text-[#9A96A6]">
                  &ldquo;{rev.comment}&rdquo;
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-[11px] text-[#9A96A6]">
                <span className="font-semibold text-white">
                  {rev.authorName}
                </span>
                {rev.productSlug ? (
                  <Link
                    href={`/product/${rev.productSlug}`}
                    className="max-w-[160px] truncate text-[#FDA4AF] hover:underline"
                  >
                    {rev.productName}
                  </Link>
                ) : (
                  <span>{formatDate(rev.createdAt)}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </RevealIn>
    </div>
  );
}
