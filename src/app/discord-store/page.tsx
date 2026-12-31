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
import { getProducts, getPublicSiteConfig } from "@/lib/data/marketplace";
import { ProductCard } from "@/components/marketplace/ProductCard";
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
  title: "Discord Store — Sản Phẩm Độc Quyền & Ticket VIP",
  description:
    "Khám phá sản phẩm độc quyền Discord, Discord Bot quản lý Store, ưu đãi thành viên VIP và quy trình mua hàng qua Ticket ANGELOFBKM STUDIO.",
};

export default async function DiscordStorePage() {
  const [allProducts, siteConfig, prefs] = await Promise.all([
    getProducts({ sort: "popular" }),
    getPublicSiteConfig(),
    getServerPreferences(),
  ]);
  const t = (vi: string, en: string) => tr(prefs.locale, vi, en);

  const discordExclusives = allProducts.filter(
    (p) => p.marketplace === "DISCORD_STORE" || p.isDiscordExclusive
  );
  const specialOffers = allProducts.filter((p) => p.discountPercent >= 25);
  const freeCommunityDrops = allProducts.filter((p) => p.isFree);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <ScrollScaleCard>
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
              {t(
                "Gian Hàng Discord Độc Quyền & Ticket VIP 24/24",
                "Exclusive Discord Store & 24/7 VIP Tickets"
              )}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#B8B4C4]">
              {t(
                "Sở hữu các gói tài nguyên độc quyền trên Discord, đồng bộ Role Khách Hàng tự động, thanh toán VietQR qua Ticket VIP và nhận hỗ trợ kỹ thuật ưu tiên từ đội ngũ ANGELOFBKM STUDIO.",
                "Access Discord-exclusive packs, automatic Customer Role sync, instant VietQR ticket billing, and priority technical support."
              )}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={siteConfig.discordTicketUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-crimson-glow inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white"
              >
                <Ticket className="h-4 w-4" />
                {t("Mở Ticket Mua Hàng", "Open Purchase Ticket")}
                <ArrowUpRight className="h-4 w-4" />
              </a>
              <a
                href={siteConfig.discordInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#141118] px-5 py-3 text-sm font-semibold text-white transition hover:border-[#E11D48]"
              >
                <MessageSquare className="h-4 w-4 text-[#FF1E42]" />
                {t("Vào Cộng Đồng Discord", "Join Discord Community")}
              </a>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-6">
            <StudioTiltCard className="p-1.5" glowIntensity="strong">
              <div className="relative aspect-[16/8] w-full overflow-hidden rounded-xl bg-[#060609]">
                <Image
                  src="/branding/ticket-banner.png"
                  alt="ANGELOFBKM STUDIO VIP Ticket"
                  fill
                  sizes="(max-width: 1024px) 100vw, 48vw"
                  className="object-cover"
                />
              </div>
            </StudioTiltCard>

            <div className="rounded-2xl border border-white/10 bg-[#060609]/85 p-5 backdrop-blur-md">
              <h2 className="flex items-center gap-2 font-display text-sm font-bold text-white">
                <Bot className="h-4 w-4 text-[#FF1E42]" />
                {t(
                  "Hướng Dẫn Mua Hàng Qua Discord Ticket",
                  "How Discord Ticket Checkout Works"
                )}
              </h2>
              <ol className="mt-3 space-y-2 text-xs text-[#B8B4C4]">
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E11D48]/20 font-bold text-[#FDA4AF]">
                    1
                  </span>
                  <span>
                    {t("Liên kết Discord tại ", "Link Discord in your ")}
                    <Link
                      href="/dashboard"
                      className="text-[#FDA4AF] underline"
                    >
                      {t("Trang Tài Khoản", "User Dashboard")}
                    </Link>{" "}
                    {t(
                      "hoặc chọn sản phẩm trực tiếp trong kênh Ticket Mua Hàng.",
                      "or pick products directly inside our Discord Purchase Ticket."
                    )}
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E11D48]/20 font-bold text-[#FDA4AF]">
                    2
                  </span>
                  <span>
                    {t("Nhận mã đơn hàng riêng ", "Receive your unique Order ID ")}
                    <code className="text-white">AOBKM-YYYYMMDD</code>{" "}
                    {t("và mã VietQR chuyển khoản tự động.", "and automatic VietQR payment code.")}
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E11D48]/20 font-bold text-[#FDA4AF]">
                    3
                  </span>
                  <span>
                    {t(
                      "Hệ thống tự xác nhận giao dịch, xuất hóa đơn điện tử, bàn giao sản phẩm & cấp Role Customer VIP.",
                      "Payment is verified automatically with instant invoice delivery and VIP Customer Role assignment."
                    )}
                  </span>
                </li>
              </ol>
            </div>
          </div>
        </div>
      </section>
      </ScrollScaleCard>

      <RevealIn className="mt-14">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#FF1E42]">
            {t("Dành Riêng Cho Thành Viên", "Members Only")}
          </p>
          <h2 className="text-chrome mt-1 font-display text-2xl font-bold">
            {t("Sản Phẩm Độc Quyền Discord", "Discord Exclusives")}
          </h2>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {discordExclusives.map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} />
          ))}
        </div>
      </RevealIn>

      <RevealIn className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#FF1E42]">
              {t("Khuyến Mãi Có Hạn", "Limited-Time Deals")}
            </p>
            <h2 className="text-chrome mt-1 font-display text-2xl font-bold">
              {t("Ưu Đãi & Mã Giảm Giá", "Special Offers & Deals")}
            </h2>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#E11D48]/35 bg-[#E11D48]/10 px-3.5 py-2 text-xs text-[#FDA4AF]">
            <Gift className="h-4 w-4" />
            {t("Nhập mã", "Use code")}{" "}
            <strong className="text-white">DISCORD10</strong>{" "}
            {t("để nhận ưu đãi thành viên Discord", "for Discord member perks")}
          </div>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {specialOffers.slice(0, 4).map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} />
          ))}
        </div>
      </RevealIn>

      {freeCommunityDrops.length > 0 && (
        <RevealIn className="mt-16">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              {t("Tài Nguyên Cộng Đồng", "Community Drops")}
            </p>
            <h2 className="text-chrome mt-1 font-display text-2xl font-bold">
              {t("Công Cụ & Quà Tặng Miễn Phí", "Free Community Releases")}
            </h2>
          </div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {freeCommunityDrops.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        </RevealIn>
      )}

      <RevealIn className="mt-16 grid gap-5 md:grid-cols-3">
        {[
          {
            icon: ShieldCheck,
            title: t("Xác Minh Giao Dịch Chuẩn Xác", "Server-Verified Payments"),
            desc: t(
              "Hóa đơn & quyền tải file chỉ mở khóa sau khi hệ thống đối soát chuyển khoản hợp lệ phía máy chủ.",
              "Invoices and download access unlock strictly after server-side payment verification."
            ),
          },
          {
            icon: CheckCircle2,
            title: t("Thông Báo Hóa Đơn Tự Động", "Automatic Digital Invoices"),
            desc: t(
              "Nhận ngay thẻ hóa đơn điện tử kèm ảnh xác nhận và tích điểm bảng xếp hạng chi tiêu tháng (!top).",
              "Receive automated invoice cards and earn monthly VIP leaderboard rankings (!top)."
            ),
          },
          {
            icon: Ticket,
            title: t("Hỗ Trợ Bàn Giao 24/24", "24/7 Ticket Fulfillment"),
            desc: t(
              "Đội ngũ Staff & Kỹ thuật viên luôn túc trực trong Discord Ticket để cài đặt và bảo hành sản phẩm.",
              "Dedicated staff available around the clock for installation and ongoing support."
            ),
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
      </RevealIn>
    </div>
  );
}
