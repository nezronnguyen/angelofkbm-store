"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Copy,
  Crown,
  Headphones,
  Layers,
  MessageSquare,
  Play,
  Shield,
  Ticket,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { isYouTubeUrl } from "@/lib/media";
import type {
  DiscordGuildStats,
  DiscordTeamMember,
} from "@/lib/discord/studio";
import type { ProductDTO } from "@/types/marketplace";

/* ==================== EXACT WATS METALLIC SECTION HEADING (`ec`) ==================== */
export function WatsSectionHeading({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="flex w-full items-center justify-center">
      <h2
        className={`bg-clip-text text-center font-display text-[clamp(2rem,4.5vw,3.25rem)] font-bold uppercase leading-[1.06] tracking-[-0.02em] text-transparent ${className}`}
        style={{
          backgroundImage:
            "linear-gradient(115deg, #ffffff 0%, #e4e4e7 38%, #a1a1aa 75%, #fafafa 100%)",
        }}
      >
        {children}
      </h2>
    </div>
  );
}

/* ==================== EXACT WATS FEATURED NUMBERED CARDS (`#paid` / `Rx`) ==================== */
export function WatsFeaturedReleases({
  products,
}: {
  products: ProductDTO[];
}) {
  const { formatMoney, openProductModal, t } = useStore();
  const featured = products.slice(0, 3);

  if (featured.length === 0) return null;

  return (
    <section
      id="paid"
      className="section-px-fluid relative z-10 flex w-full scroll-mt-0 flex-col justify-center pt-20 pb-16 lg:pt-28"
    >
      <div className="container-fluid">
        <div className="mb-12 text-center">
          <WatsSectionHeading>
            {t("Sản Phẩm Nổi Bật", "Featured Releases")}
          </WatsSectionHeading>
          <p className="mx-auto mt-4 max-w-xl text-center text-[15.5px] leading-relaxed text-[#888888] sm:text-lg">
            {t(
              "Những tài nguyên được yêu thích nhất tại ANGELOFBKM STUDIO — tối ưu chuẩn, hỗ trợ mỗi ngày.",
              "A few of our most-loved releases — built right, supported daily."
            )}
          </p>
        </div>

        <div
          className={
            featured.length === 1
              ? "mx-auto grid max-w-[480px] grid-cols-1 gap-x-7 gap-y-12"
              : featured.length === 2
                ? "mx-auto grid max-w-[960px] grid-cols-1 gap-x-7 gap-y-12 md:grid-cols-2"
                : "grid grid-cols-1 gap-x-7 gap-y-12 md:grid-cols-2 lg:grid-cols-3"
          }
        >
          {featured.map((product, idx) => {
            const num = String(idx + 1).padStart(2, "0");
            const pos = idx % 3;
            const cornerClass =
              featured.length < 3
                ? "rounded-2xl"
                : pos === 0
                  ? "rounded-2xl lg:rounded-l-2xl lg:rounded-r-none"
                  : pos === 1
                    ? "rounded-2xl lg:rounded-none"
                    : "rounded-2xl lg:rounded-r-2xl lg:rounded-l-none";
            const hasVideo = (product.galleryUrls || []).some((u) =>
              isYouTubeUrl(u)
            );
            const tagLine =
              product.frameworks.length > 0
                ? product.frameworks.join(" · ")
                : product.categoryName;

            return (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: false, amount: 0.1 }}
                transition={{
                  duration: 0.45,
                  delay: idx * 0.09,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="flex h-full w-full min-w-0 flex-col gap-3 text-left"
              >
                {/* Exact Wats Metallic Number Index 01, 02, 03 */}
                <span
                  className="w-fit bg-clip-text text-[28px] font-bold leading-none tabular-nums text-transparent"
                  style={{
                    backgroundImage:
                      "linear-gradient(115deg, #ffffff 0%, #d4d4d8 55%, #8c8c96 100%)",
                  }}
                >
                  {num}
                </span>

                <article className="flex w-full min-w-0 flex-1 flex-col gap-4">
                  {/* Connected-Corner 16:9 Media Box */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => openProductModal(product)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openProductModal(product);
                      }
                    }}
                    className={`group relative aspect-video w-full cursor-pointer overflow-hidden border border-white/[0.08] bg-[#060608] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/75 ${cornerClass}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={product.thumbnailUrl}
                      alt={product.name}
                      loading="lazy"
                      decoding="async"
                      className="block h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          "radial-gradient(88% 82% at 50% 48%, transparent 52%, rgba(0, 0, 0, 0.58) 100%)",
                      }}
                    />
                    {hasVideo && (
                      <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-0.5 text-[10.5px] font-semibold text-white/90 backdrop-blur-md">
                        <Play className="h-2.5 w-2.5 fill-current" />
                        <span>Demo</span>
                      </span>
                    )}
                  </div>

                  {/* Title + Price + Tags (strictly constrained to card width) */}
                  <div className="grid min-w-0 gap-1.5">
                    <div className="flex min-w-0 items-baseline justify-between gap-3">
                      <h3
                        title={product.name}
                        className="min-w-0 flex-1 truncate font-display text-[19px] font-bold uppercase leading-snug tracking-[-0.02em] text-white sm:text-[20px]"
                      >
                        {product.name}
                      </h3>
                      <p
                        className={`shrink-0 whitespace-nowrap text-[16px] font-bold tabular-nums ${
                          product.isFree ? "text-[#34d399]" : "text-white"
                        }`}
                      >
                        {formatMoney(product.priceCents, {
                          isFree: product.isFree,
                        })}
                      </p>
                    </div>
                    {tagLine && (
                      <p className="truncate text-[14px] text-white/75">
                        {tagLine}
                      </p>
                    )}
                  </div>

                  <p className="line-clamp-2 break-words text-[13.5px] leading-relaxed text-white/55">
                    {product.shortDescription}
                  </p>

                  {/* Bottom Divider: Verified + Wats Gloss Pill Button */}
                  <div className="mt-auto flex items-center justify-between gap-4 border-t border-white/[0.14] pt-3">
                    <p className="relative z-10 flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-bold text-white/85">
                      <Check
                        size={14}
                        strokeWidth={2.6}
                        className="shrink-0 text-[#4ade80]"
                      />
                      <span>AngelOfBKM Verified</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => openProductModal(product)}
                      className="studio-gloss cursor-pointer whitespace-nowrap rounded-full px-5 py-2 text-[13.5px] font-bold active:scale-[0.98]"
                    >
                      {product.isFree
                        ? t("Tải Miễn Phí", "Download")
                        : t("Xem Sản Phẩm", "View Release")}
                    </button>
                  </div>
                </article>
              </motion.div>
            );
          })}
        </div>

        <div className="mt-12 flex justify-center">
          <Link
            href="/store"
            className="inline-flex items-center gap-2 rounded-full border border-white/[0.18] bg-white/[0.06] px-6 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:border-white/[0.35] hover:bg-white/[0.11]"
          >
            <span>{t("Xem toàn bộ kho danh sách", "Browse all releases")}</span>
            <ArrowRight size={15} strokeWidth={2.25} />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ==================== EXACT WATS CONTACT + LIVE DISCORD TEAM (`#contact` / `XO`) ==================== */
export function WatsContactAndTeamSection({
  members,
  guildStats,
  discordInviteUrl,
}: {
  members: DiscordTeamMember[];
  guildStats: DiscordGuildStats;
  discordInviteUrl: string;
}) {
  const { notify, t } = useStore();
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [copiedUserId, setCopiedUserId] = useState<string | null>(null);

  const channels = [
    {
      num: "01",
      name: "Discord Server",
      handle: guildStats.connected
        ? `${guildStats.onlineCount} Online · ${guildStats.memberCount} ${t("TV", "Members")}`
        : "ANGELOFBKM STUDIO",
      meta: t(
        "Cộng đồng chính thức, cập nhật bản mới & thông báo",
        "Official community, release notes & announcements"
      ),
      cta: t("Vào Discord", "Open Discord"),
      href: discordInviteUrl,
      external: true,
      icon: MessageSquare,
    },
    {
      num: "02",
      name: t("7 Phòng Gian Hàng", "7 Discord Store Rooms"),
      handle: "Launcher · Scripts · Maps · Modpack · Bot",
      meta: t(
        "Mọi sản phẩm đồng bộ trực tiếp 2 chiều Web ↔ Discord",
        "Every product synced live 2-way between Web & Discord"
      ),
      cta: t("Xem Gian Hàng", "Open Store"),
      href: "/store",
      external: false,
      icon: Layers,
    },
    {
      num: "03",
      name: t("Hệ Thống Ticket VIP", "VIP Ticket System"),
      handle: t("VietQR & USD Tự Động", "Auto VietQR & USD"),
      meta: t(
        "Mở ticket mua hàng, báo giá Staff & xuất hóa đơn tự động",
        "Open purchase tickets, staff quotes & automated invoices"
      ),
      cta: t("Xem Discord Store", "Visit Store"),
      href: "/discord-store",
      external: false,
      icon: Ticket,
    },
    {
      num: "04",
      name: t("Hỗ Trợ Kỹ Thuật 24/7", "24/7 Technical Support"),
      handle: t("Cài đặt · Tùy chỉnh · Bảo hành", "Setup · Custom · Warranty"),
      meta: t(
        "Đội ngũ Admin & Staff xác minh trực tiếp qua Role Discord",
        "Verified Admin & Staff support synced from Discord Roles"
      ),
      cta: t("Trung tâm hỗ trợ", "Get Support"),
      href: "/support",
      external: false,
      icon: Headphones,
    },
  ];

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(discordInviteUrl);
    } catch {
      // ignore
    }
    setCopiedInvite(true);
    notify(t("Đã sao chép link mời Discord!", "Discord invite copied!"), "info");
    setTimeout(() => setCopiedInvite(false), 2400);
  }

  function copyHandle(member: DiscordTeamMember) {
    const handle = `@${member.username}`;
    navigator.clipboard?.writeText(handle).catch(() => {});
    setCopiedUserId(member.id);
    notify(t(`Đã sao chép ${handle}`, `Copied ${handle}`), "info");
    setTimeout(() => setCopiedUserId(null), 2000);
  }

  return (
    <section
      id="contact"
      className="section-px-fluid relative z-10 flex w-full scroll-mt-0 flex-col justify-center pt-24 pb-16 lg:pt-28"
    >
      <div className="container-fluid">
        <div className="mb-12 text-center">
          <WatsSectionHeading>
            {t("Liên Hệ & Đội Ngũ", "Contact & Team")}
          </WatsSectionHeading>
          <p className="mx-auto mt-4 max-w-xl text-center text-[15.5px] leading-relaxed text-[#888888] sm:text-lg">
            {t(
              "Tư vấn trước khi mua, thiết kế FiveM / Discord Bot theo yêu cầu và hỗ trợ kỹ thuật trực tiếp.",
              "Pre-purchase questions, custom FiveM & Discord Bot builds, and direct developer support."
            )}
          </p>
        </div>

        {/* Exact Wats Studio 2-Column Direct Channels Split (`XO`) */}
        <div className="mx-auto mt-12 grid max-w-[1280px] grid-cols-1 items-center gap-12 text-left lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.15fr)] lg:gap-20 xl:gap-28">
          <div>
            <p className="inline-flex items-center gap-2.5 font-mono text-[12px] text-white/60">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#4ade80] opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#22c55e] shadow-[0_0_8px_rgba(74,222,128,0.85)]" />
              </span>
              <span>
                {guildStats.connected
                  ? `Discord support · ${guildStats.onlineCount} Online`
                  : "Discord support 24/7"}
              </span>
            </p>

            <h3 className="mt-4 font-display text-[26px] font-medium leading-[1.15] tracking-[-0.02em] text-white sm:text-[32px]">
              {t(
                "Trao đổi trực tiếp cùng đội ngũ phát triển sản phẩm",
                "Talk directly with the people who build the systems"
              )}
            </h3>

            <p className="mt-4 max-w-md text-[14.5px] leading-[1.6] text-white/55">
              {t(
                "Nhận hỗ trợ cài đặt, đồng bộ tài nguyên, thanh toán VietQR tự động hoặc đặt làm riêng cho server FiveM, Minecraft và Discord.",
                "Get help with installation, asset delivery, VietQR / USD billing, or custom builds for FiveM, Minecraft, and Discord."
              )}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href={discordInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="studio-btn-chrome studio-btn-static inline-flex h-10 items-center gap-2 rounded-full px-5 text-[13.5px] font-medium"
              >
                <MessageSquare size={15} />
                <span>{t("Tham gia Discord", "Join Discord")}</span>
                <ArrowRight size={15} strokeWidth={2.25} />
              </a>

              <button
                type="button"
                onClick={copyInvite}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg px-3 text-[13px] font-medium text-white/75 transition-colors hover:text-white"
              >
                {copiedInvite ? (
                  <>
                    <Check size={15} className="text-[#34d399]" />
                    <span>{t("Đã sao chép link", "Invite copied")}</span>
                  </>
                ) : (
                  <>
                    <Copy size={15} className="text-white/65" />
                    <span>{t("Sao chép link mời", "Copy invite")}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between border-b border-white/[0.08] px-4 pb-3 font-mono text-[11px] uppercase tracking-[0.2em] text-white/35">
              <span>{t("Kênh Kết Nối Trực Tiếp", "Direct Channels")}</span>
              <span className="tabular-nums">04 Platforms</span>
            </div>

            <div className="mt-2 space-y-1">
              {channels.map((ch) => {
                const Icon = ch.icon;
                const inner = (
                  <>
                    <div className="relative z-10 flex min-w-0 items-center gap-4">
                      <span className="w-5 shrink-0 font-mono text-[11px] tabular-nums text-white/30 transition-colors group-hover:text-white/75">
                        {ch.num}
                      </span>
                      <Icon
                        size={18}
                        className="shrink-0 text-white/60 transition-colors group-hover:text-white"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <h4 className="text-[15.5px] font-semibold text-white/95 transition-colors group-hover:text-white">
                            {ch.name}
                          </h4>
                          <span className="truncate font-mono text-[12px] text-white/40 transition-colors group-hover:text-white/75">
                            {ch.handle}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[13px] leading-snug text-white/45 transition-colors group-hover:text-white/70">
                          {ch.meta}
                        </p>
                      </div>
                    </div>
                    <span className="relative z-10 inline-flex shrink-0 items-center gap-1.5 text-[12.5px] font-medium text-white/45 transition-colors group-hover:text-white">
                      <span className="hidden sm:inline">{ch.cta}</span>
                      <ArrowRight
                        size={15}
                        strokeWidth={2.2}
                        className="text-white/35 transition-colors group-hover:text-white"
                      />
                    </span>
                  </>
                );

                return ch.external ? (
                  <a
                    key={ch.num}
                    href={ch.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative flex items-center justify-between gap-4 rounded-xl px-4 py-4 transition-colors duration-150 hover:bg-white/[0.03]"
                  >
                    {inner}
                  </a>
                ) : (
                  <Link
                    key={ch.num}
                    href={ch.href}
                    className="group relative flex items-center justify-between gap-4 rounded-xl px-4 py-4 transition-colors duration-150 hover:bg-white/[0.03]"
                  >
                    {inner}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>

        {/* Live Discord Admin & Staff Roster integrated seamlessly in Wats minimalist style */}
        {members.length > 0 && (
          <div className="mx-auto mt-16 max-w-[1280px] border-t border-white/[0.08] pt-12">
            <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-white/45">
                  {t(
                    "ĐỒNG BỘ TRỰC TIẾP ROLE DISCORD",
                    "LIVE DISCORD ROLE ROSTER"
                  )}
                </p>
                <h3 className="mt-1.5 font-display text-xl font-bold text-white sm:text-2xl">
                  {t(
                    "Đội Ngũ Admin & Staff Chính Thức",
                    "Verified Admin & Staff Team"
                  )}
                </h3>
              </div>
              {guildStats.connected && (
                <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.03] px-3.5 py-1.5 font-mono text-xs text-white/75">
                  <span className="h-2 w-2 rounded-full bg-[#22c55e] shadow-[0_0_8px_rgba(34,197,94,0.85)]" />
                  {guildStats.onlineCount} Online / {guildStats.memberCount}{" "}
                  {t("Thành viên", "Members")}
                </span>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {members.map((member) => {
                const accent =
                  member.highestRoleColor ||
                  (member.isAdmin ? "#ff5255" : "#ffeea8");
                return (
                  <div
                    key={member.id}
                    className="group relative overflow-hidden rounded-2xl border border-white/[0.09] bg-white/[0.025] p-5 transition-colors duration-200 hover:border-white/[0.22] hover:bg-white/[0.045]"
                  >
                    <div
                      aria-hidden="true"
                      style={{
                        background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
                      }}
                      className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] opacity-80"
                    />
                    <div className="flex items-center gap-3.5">
                      <div className="relative shrink-0">
                        <div
                          style={{ borderColor: `${accent}80` }}
                          className="relative h-14 w-14 overflow-hidden rounded-full border-2 bg-black"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={member.avatarUrl}
                            alt={member.displayName}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <span
                          style={{ backgroundColor: accent }}
                          className="absolute -right-0.5 -bottom-0.5 flex h-5 w-5 items-center justify-center rounded-full text-black ring-2 ring-black"
                        >
                          {member.isAdmin ? (
                            <Crown className="h-3 w-3" />
                          ) : (
                            <Shield className="h-3 w-3" />
                          )}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <h4 className="truncate font-display text-sm font-bold text-white">
                          {member.displayName}
                        </h4>
                        <button
                          type="button"
                          onClick={() => copyHandle(member)}
                          className="mt-0.5 inline-flex max-w-full cursor-pointer items-center gap-1 font-mono text-xs text-white/50 transition hover:text-white"
                        >
                          <span className="truncate">@{member.username}</span>
                          {copiedUserId === member.id ? (
                            <Check className="h-3 w-3 shrink-0 text-[#4ade80]" />
                          ) : (
                            <Copy className="h-3 w-3 shrink-0 opacity-60" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-1.5 border-t border-white/[0.07] pt-3">
                      {member.roles.map((role) => (
                        <span
                          key={role.id}
                          style={{
                            color: role.colorHex,
                            borderColor: `${role.colorHex}40`,
                            backgroundColor: `${role.colorHex}12`,
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                        >
                          <span
                            style={{ backgroundColor: role.colorHex }}
                            className="h-1.5 w-1.5 rounded-full"
                          />
                          {role.name}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

/* ==================== EXACT WATS FAQ ACCORDION (`GV`) ==================== */
export function WatsFaqSection({
  discordInviteUrl,
}: {
  discordInviteUrl: string;
}) {
  const { t } = useStore();
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const faqs: Array<{
    q: string;
    answer?: string;
    steps?: Array<{ title: string; body: string }>;
    link?: { label: string; href: string; external?: boolean };
  }> = [
    {
      q: t("Quy trình mua hàng hoạt động như thế nào?", "How does it work?"),
      steps: [
        {
          title: t("Chọn tài nguyên hoặc dịch vụ", "Choose a release or service"),
          body: t(
            "Duyệt kho FiveM Launcher, Scripts, Maps/MLO, Minecraft Modpack, Discord Bot hoặc dịch vụ Cày Thuê trên Website hoặc 7 phòng Discord.",
            "Pick any FiveM Launcher, Script, Map/MLO, Minecraft Modpack, Discord Bot, or Boosting service from the Web or our 7 Discord rooms."
          ),
        },
        {
          title: t("Thanh toán VietQR hoặc USD", "Checkout via VietQR or USD"),
          body: t(
            "Tạo đơn trực tiếp trên website hoặc mở Ticket tại Server Discord để thanh toán tự động qua VietQR 24/7.",
            "Place an order on the website or open a Discord Purchase Ticket for fast automated VietQR or USD billing."
          ),
        },
        {
          title: t("Nhận hóa đơn & bàn giao tức thì", "Instant invoice & delivery"),
          body: t(
            "Hệ thống tự động xuất hóa đơn, cấp Role khách hàng VIP và bàn giao tài nguyên ngay lập tức.",
            "Our system automatically issues your invoice, syncs your VIP Customer role, and delivers your files right away."
          ),
        },
        {
          title: t("Cài đặt & hỗ trợ 24/7", "Install & 24/7 support"),
          body: t(
            "Đội ngũ Admin & Staff hỗ trợ cài đặt, cấu hình QBOX / QBCore / ESX và cập nhật bản vá hoàn toàn miễn phí.",
            "Our verified Admin & Staff team helps you configure QBOX / QBCore / ESX with continuous free updates."
          ),
        },
      ],
      link: {
        label: t("Khám phá kho sản phẩm ngay", "Browse full store"),
        href: "/store",
      },
    },
    {
      q: t(
        "Sản phẩm trên Website và Discord có giống nhau không?",
        "Are Website and Discord products synced?"
      ),
      answer: t(
        "Hoàn toàn đồng bộ 2 chiều 100%. Khi Admin đăng sản phẩm mới trên Website, hệ thống tự động đăng lên đúng phòng trong 7 phòng Gian Hàng Discord kèm giá VNĐ/USD và link mua hàng, và ngược lại.",
        "Yes — 100% two-way synced. Publishing a product in Admin automatically posts it to the matching Discord Storefront room with live pricing and purchase links."
      ),
    },
    {
      q: t(
        "Hỗ trợ những phương thức thanh toán & tiền tệ nào?",
        "What payment methods and currencies do you accept?"
      ),
      answer: t(
        "ANGELOFBKM STUDIO hỗ trợ chuyển khoản ngân hàng VietQR 24/7 (tự động xác nhận qua SePay / Ticket Discord) và hiển thị chuyển đổi linh hoạt giữa VNĐ (₫) và USD ($).",
        "We support 24/7 VietQR bank transfers (auto-verified via Discord Tickets & SePay) with seamless VND (₫) and USD ($) currency switching."
      ),
    },
    {
      q: t(
        "Dịch vụ Cày Thuê có cần cung cấp mật khẩu không?",
        "Do boosting services require my password?"
      ),
      answer: t(
        "Không bao giờ. ANGELOFBKM STUDIO cam kết an toàn tuyệt đối 100%, thực hiện co-op trực tiếp trong server riêng — không yêu cầu mật khẩu, mã 2FA hay cookie tài khoản.",
        "Never. ANGELOFBKM STUDIO enforces a strict zero-password policy — all co-op services run safely in private VIP servers without passwords or cookies."
      ),
    },
    {
      q: t("Chính sách bảo hành & hoàn tiền ra sao?", "Do you offer refunds?"),
      answer: t(
        "Các sản phẩm số được bảo hành lỗi kỹ thuật trọn đời theo phiên bản hỗ trợ. Trường hợp đơn trùng lặp, chưa bàn giao hoặc lỗi chưa thể khắc phục từ phía Studio sẽ được xem xét hoàn tiền minh bạch trong 48 giờ.",
        "Digital assets include dedicated technical support and bug-fix warranty. Refunds are reviewed within 48 hours for duplicate orders, undelivered items, or unresolved issues on our side."
      ),
      link: {
        label: t("Đọc chính sách hoàn tiền", "Read refund policy"),
        href: "/legal/refunds",
      },
    },
    {
      q: t("Cần hỗ trợ nhanh thì liên hệ ở đâu?", "Where do I get fast help?"),
      answer: t(
        "Server Discord chính thức của ANGELOFBKM STUDIO là kênh nhanh nhất để gặp trực tiếp đội ngũ Admin & Staff xác minh 24/7.",
        "Our official Discord server is the fastest way to reach verified Admins & Staff 24/7 for tickets, setup help, or custom builds."
      ),
      link: {
        label: t("Mở Discord ngay", "Open Discord"),
        href: discordInviteUrl,
        external: true,
      },
    },
  ];

  return (
    <section className="section-px-fluid relative z-10 flex w-full flex-col justify-center py-20">
      <div className="mx-auto w-full max-w-3xl px-2 sm:px-6">
        <div className="text-center">
          <WatsSectionHeading>
            {t("Câu Hỏi Thường Gặp", "Frequently Asked Questions")}
          </WatsSectionHeading>
          <p className="mx-auto mt-5 max-w-xl text-center text-[15.5px] leading-relaxed text-[#888888] sm:text-lg">
            {t(
              "Mọi thông tin về bàn giao, thanh toán và hỗ trợ. Nếu vẫn còn thắc mắc, hãy nhắn trực tiếp trên Discord.",
              "Everything about licenses, delivery and payment. If something is missing, ask us on Discord."
            )}
          </p>
        </div>

        <ul className="mt-12 border-t border-white/[0.12] text-left">
          {faqs.map((item, idx) => {
            const open = openIdx === idx;
            const panelId = `faq-panel-${idx}`;
            return (
              <li
                key={item.q}
                className="relative border-b border-white/[0.12]"
              >
                {/* Exact Wats Studio Active Left Vertical Bar */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-5 bottom-5 -left-3 w-[2px] rounded-full transition-opacity duration-300 sm:-left-5 ${
                    open ? "opacity-100" : "opacity-0"
                  }`}
                  style={{
                    background:
                      "linear-gradient(180deg, #ffffff 0%, rgba(255, 255, 255, 0.25) 100%)",
                  }}
                />
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() => setOpenIdx(open ? null : idx)}
                  className="flex w-full cursor-pointer items-center justify-between gap-6 py-6 text-left text-[16px] font-semibold text-[#d8d8de] transition-colors duration-200 hover:text-white sm:text-[17px]"
                >
                  <span>{item.q}</span>
                  <span
                    aria-hidden="true"
                    className={`shrink-0 text-lg font-medium transition-transform duration-200 ${
                      open
                        ? "rotate-45 text-white"
                        : "rotate-0 text-white/55"
                    }`}
                  >
                    +
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div
                      id={panelId}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="pr-6 pb-6">
                        {item.steps ? (
                          <ol className="space-y-4">
                            {item.steps.map((st, sIdx) => (
                              <li
                                key={st.title}
                                className="flex items-start gap-3.5"
                              >
                                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-white/[0.2] text-[12px] font-semibold tabular-nums text-white/80">
                                  {sIdx + 1}
                                </span>
                                <div className="min-w-0">
                                  <p className="text-[15px] font-semibold text-white">
                                    {st.title}
                                  </p>
                                  <p className="mt-1 text-[14.5px] leading-relaxed text-[#b8b8c0]">
                                    {st.body}
                                  </p>
                                </div>
                              </li>
                            ))}
                          </ol>
                        ) : (
                          <p className="text-[15px] leading-[1.7] text-[#b8b8c0]">
                            {item.answer}
                          </p>
                        )}
                        {item.link && (
                          <div className="mt-4">
                            {item.link.external ? (
                              <a
                                href={item.link.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-block text-[14.5px] font-medium text-white underline decoration-white/35 underline-offset-4 transition-colors hover:decoration-white"
                              >
                                {item.link.label}
                              </a>
                            ) : (
                              <Link
                                href={item.link.href}
                                className="inline-block text-[14.5px] font-medium text-white underline decoration-white/35 underline-offset-4 transition-colors hover:decoration-white"
                              >
                                {item.link.label}
                              </Link>
                            )}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>

        <p className="mt-12 text-center text-[15px] text-[#888888]">
          {t("Vẫn còn câu hỏi?", "Still have questions?")}{" "}
          <a
            href={discordInviteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-white underline decoration-white/35 underline-offset-4 transition-colors hover:decoration-white"
          >
            {t("Tham gia Discord của chúng tôi", "Join our Discord")}
          </a>
        </p>
      </div>
    </section>
  );
}
