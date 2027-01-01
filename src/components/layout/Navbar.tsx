"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Blocks,
  ChevronRight,
  Crown,
  DollarSign,
  Gamepad2,
  Heart,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Shield,
  ShoppingCart,
  Sparkles,
  User,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useStore } from "@/components/providers/StoreProvider";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const {
    cartCount,
    wishlistIds,
    setCartOpen,
    siteConfig,
    locale,
    setLocale,
    currency,
    setCurrency,
    t,
  } = useStore();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  const isHome = pathname === "/";

  const centerLinks = [
    { href: "/store", label: t("Kho Tài Nguyên", "All Releases"), icon: DollarSign },
    { href: "/fivem", label: "FiveM", icon: Sparkles },
    { href: "/minecraft", label: "Minecraft", icon: Blocks },
    { href: "/services", label: t("Dịch Vụ", "Services"), icon: Gamepad2 },
    { href: "/#contact", label: t("Liên Hệ", "Contact"), icon: Users },
  ];

  const mobileTiles = [
    {
      href: "/store",
      label: t("Tất Cả Gian Hàng", "All Store"),
      subtitle: t("Kho tài nguyên", "Full catalog"),
      icon: DollarSign,
      iconColor: "text-[#34d399]",
    },
    {
      href: "/fivem",
      label: "FiveM",
      subtitle: "Launcher · Scripts · MLO",
      icon: Sparkles,
      iconColor: "text-[#fb923c]",
    },
    {
      href: "/minecraft",
      label: "Minecraft",
      subtitle: "Modpack · Plugins",
      icon: Blocks,
      iconColor: "text-[#93c5fd]",
    },
    {
      href: "/roblox",
      label: t("Cày Thuê & Dịch Vụ", "Boosting & Services"),
      subtitle: t("An toàn 100%", "100% Safe Co-Op"),
      icon: Gamepad2,
      iconColor: "text-[#fda4af]",
    },
  ];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!accountOpen) return;
    const onDown = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAccountOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [accountOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 768) setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [mobileOpen]);

  const userInitial = (
    session?.user?.discordUsername ||
    session?.user?.name ||
    "A"
  )
    .slice(0, 1)
    .toUpperCase();

  return (
    <>
      <header className="fixed top-0 left-0 z-50 w-full bg-transparent">
        {/* ================= DESKTOP NAVBAR — 100% WATS STUDIO 3-COLUMN SKELETON ================= */}
        <div
          className={cn(
            "hidden w-full transition-colors duration-300 md:block",
            scrolled || !isHome
              ? "border-b border-white/[0.07] bg-black/75 backdrop-blur-xl"
              : "bg-transparent"
          )}
        >
          <div className="container-fluid section-px-fluid">
            <div className="grid h-20 grid-cols-[1fr_auto_1fr] items-center gap-4 lg:h-24">
              {/* Left: Circular Rounded Brand Logo */}
              <div className="justify-self-start">
                <BrandLogo size="md" />
              </div>

              {/* Center: Wats-style clean spacious icon + label navigation */}
              <nav
                aria-label={t("Điều hướng chính", "Main navigation")}
                className="flex items-center gap-1 justify-self-center lg:gap-1.5"
              >
                {centerLinks.map((link) => {
                  const Icon = link.icon;
                  const active =
                    link.href !== "/#contact" &&
                    (pathname === link.href ||
                      pathname.startsWith(`${link.href}/`));
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      className={cn(
                        "inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-[14.5px] font-semibold transition-colors lg:px-4",
                        active
                          ? "bg-white/[0.08] text-white"
                          : "text-white/65 hover:bg-white/[0.04] hover:text-white"
                      )}
                    >
                      <Icon className="h-[16px] w-[16px] shrink-0" />
                      <span>{link.label}</span>
                    </Link>
                  );
                })}
              </nav>

              {/* Right: Compact VI/VNĐ + Cart + White Gloss Discord Pill | Account / Sign In */}
              <div className="flex items-center gap-2.5 justify-self-end lg:gap-3">
                {/* Tiny dual language + currency toggles */}
                <div className="hidden shrink-0 items-center gap-1 rounded-full border border-white/[0.12] bg-white/[0.04] p-0.5 xl:inline-flex">
                  <button
                    type="button"
                    onClick={() => setLocale(locale === "vi" ? "en" : "vi")}
                    title={t("Chuyển ngôn ngữ VI / EN", "Switch language")}
                    className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[10.5px] font-bold text-white/80 transition hover:bg-white/10 hover:text-white"
                  >
                    {locale.toUpperCase()}
                  </button>
                  <span className="h-3 w-px shrink-0 bg-white/15" />
                  <button
                    type="button"
                    onClick={() =>
                      setCurrency(currency === "VND" ? "USD" : "VND")
                    }
                    title={t("Chuyển tiền tệ VNĐ / USD", "Switch currency")}
                    className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[10.5px] font-bold text-white/80 transition hover:bg-white/10 hover:text-white"
                  >
                    {currency === "VND" ? "₫ VNĐ" : "$ USD"}
                  </button>
                </div>

                {/* Cart Circle Button */}
                <button
                  type="button"
                  onClick={() => setCartOpen(true)}
                  aria-label={t("Mở giỏ hàng", "Open cart")}
                  className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.14] bg-white/[0.05] text-white/80 transition hover:border-white/30 hover:bg-white/[0.1] hover:text-white"
                >
                  <ShoppingCart className="h-4 w-4" />
                  {cartCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF1E42] px-1 text-[10px] font-bold text-white">
                      {cartCount}
                    </span>
                  )}
                </button>

                {/* Exact Wats White Gloss Discord Pill */}
                <a
                  href={siteConfig.discordInviteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="studio-btn-chrome studio-btn-static inline-flex h-10 min-w-[108px] items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-[13.5px] font-semibold active:scale-[0.98]"
                >
                  <MessageSquare className="h-[15px] w-[15px]" />
                  <span>Discord</span>
                </a>

                <span
                  aria-hidden="true"
                  className="h-5 w-px shrink-0 bg-white/25"
                />

                {/* Account Avatar Dropdown or Specular Log In Button */}
                {session?.user ? (
                  <div ref={accountRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setAccountOpen((o) => !o)}
                      aria-expanded={accountOpen}
                      aria-haspopup="menu"
                      aria-label={t("Menu tài khoản", "Account menu")}
                      className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#0a0a0c] p-[2px] ring-2 ring-white/55 transition-all hover:ring-white"
                    >
                      {session.user.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={session.user.image}
                          alt={session.user.name || "Account"}
                          className="h-full w-full rounded-full object-cover"
                        />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center rounded-full bg-white/[0.08] text-[13px] font-semibold text-white">
                          {userInitial}
                        </span>
                      )}
                    </button>

                    <AnimatePresence>
                      {accountOpen && (
                        <motion.div
                          role="menu"
                          initial={{ opacity: 0, y: 8, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 6, scale: 0.97 }}
                          transition={{
                            duration: 0.16,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="absolute right-0 z-50 mt-3 w-[272px] overflow-hidden rounded-2xl border border-white/[0.1] bg-[#08080b]/95 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.95)] backdrop-blur-2xl"
                        >
                          <div
                            className="relative px-5 py-4"
                            style={{
                              background:
                                "radial-gradient(85% 95% at 50% 0%, rgba(255, 255, 255, 0.04) 0%, transparent 78%)",
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-[15px] font-semibold tracking-tight text-white">
                                {session.user.discordUsername ||
                                  session.user.name ||
                                  t("Thành viên", "Member")}
                              </p>
                              {session.user.role === "ADMIN" && (
                                <span className="shrink-0 rounded-full bg-[#f59e0b]/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#fbbf24]">
                                  Admin
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-[12.5px] text-white/55">
                              {session.user.email}
                            </p>
                          </div>

                          <div className="mx-5 h-px bg-white/[0.07]" />

                          <div className="flex flex-col py-1.5">
                            <Link
                              href="/dashboard"
                              onClick={() => setAccountOpen(false)}
                              className="flex w-full items-center gap-3 px-5 py-2.5 text-left text-[13.5px] font-semibold text-white/95 transition-colors hover:bg-white/[0.05]"
                            >
                              <LayoutDashboard className="h-4 w-4 shrink-0 text-white/75" />
                              <span>{t("Trang Tài Khoản", "Dashboard")}</span>
                            </Link>
                            <Link
                              href="/dashboard?tab=wishlist"
                              onClick={() => setAccountOpen(false)}
                              className="flex w-full items-center justify-between gap-3 px-5 py-2.5 text-left text-[13.5px] font-semibold text-white/95 transition-colors hover:bg-white/[0.05]"
                            >
                              <span className="flex items-center gap-3">
                                <Heart className="h-4 w-4 shrink-0 text-white/75" />
                                <span>{t("Đã Lưu", "Saved")}</span>
                              </span>
                              <span className="rounded-full bg-white/[0.07] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-white/85">
                                {wishlistIds.length}
                              </span>
                            </Link>
                            {session.user.role === "ADMIN" && (
                              <Link
                                href="/admin"
                                onClick={() => setAccountOpen(false)}
                                className="flex w-full items-center gap-3 px-5 py-2.5 text-left text-[13.5px] font-semibold text-white/95 transition-colors hover:bg-white/[0.05]"
                              >
                                <Shield className="h-4 w-4 shrink-0 text-[#fbbf24]" />
                                <span>{t("Admin Dashboard", "Admin Dashboard")}</span>
                              </Link>
                            )}
                          </div>

                          <div className="mx-5 h-px bg-white/[0.07]" />

                          <button
                            type="button"
                            onClick={() => signOut({ callbackUrl: "/" })}
                            className="group flex w-full items-center justify-between px-5 py-3.5 text-left text-[13.5px] font-semibold text-white/80 transition-colors hover:bg-[#f87171]/[0.08] hover:text-[#f87171]"
                          >
                            <span>{t("Đăng Xuất", "Sign Out")}</span>
                            <LogOut className="h-[15px] w-[15px] text-white/50 transition-colors group-hover:text-[#f87171]" />
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ) : (
                  <Link
                    href="/auth/signin"
                    className="inline-flex h-10 min-w-[114px] items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/20 bg-white/[0.06] px-5 text-[13.5px] font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] transition hover:border-white/40 hover:bg-white/[0.12] active:scale-[0.98]"
                  >
                    <User className="h-4 w-4" />
                    <span>{t("Đăng Nhập", "Log in")}</span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ================= MOBILE FLOATING PILL NAVBAR — 100% WATS STUDIO ================= */}
        <div className="fixed inset-x-3 top-3 z-50 md:hidden">
          <div className="mx-auto flex h-14 max-w-md items-center justify-between gap-2 rounded-full border border-white/[0.16] bg-[#0a0a0c]/88 px-3.5 backdrop-blur-xl">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="flex shrink-0 items-center gap-2 rounded-full pl-0.5"
            >
              <span className="relative h-9 w-9 overflow-hidden rounded-full">
                <Image
                  src="/branding/logo-rounded.png"
                  alt="ANGELOFBKM"
                  fill
                  sizes="36px"
                  className="object-contain"
                />
              </span>
              <span className="text-[12.5px] font-bold tracking-wider text-white">
                ANGELOFBKM
              </span>
            </Link>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                aria-label={t("Giỏ hàng", "Cart")}
                className="relative flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.14] bg-white/[0.06] text-white/85"
              >
                <ShoppingCart className="h-3.5 w-3.5" />
                {cartCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF1E42] px-1 text-[9px] font-bold text-white">
                    {cartCount}
                  </span>
                )}
              </button>

              <a
                href={siteConfig.discordInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="studio-btn-chrome studio-btn-static inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[12px] font-semibold"
              >
                <MessageSquare className="h-3 w-3" />
                <span>Discord</span>
              </a>

              <button
                type="button"
                onClick={() => setMobileOpen((o) => !o)}
                aria-label={mobileOpen ? "Close menu" : "Open menu"}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.14] bg-white/[0.06] text-white/85 transition hover:bg-white/[0.12]"
              >
                {mobileOpen ? (
                  <X className="h-4 w-4" />
                ) : (
                  <Menu className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* ================= MOBILE BENTO DRAWER — 100% WATS STUDIO ================= */}
        <AnimatePresence>
          {mobileOpen && (
            <>
              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => setMobileOpen(false)}
                className="fixed inset-0 z-40 bg-black/70 backdrop-blur-[3px] md:hidden"
              />
              <motion.div
                initial={{ opacity: 0, y: -12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.97 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="fixed inset-x-3 top-[76px] z-50 mx-auto max-w-md md:hidden"
              >
                <nav
                  aria-label="Mobile navigation"
                  className="space-y-2.5 rounded-[24px] border border-white/[0.1] bg-[#0a0c13]/94 p-2.5 backdrop-blur-2xl"
                >
                  <div className="grid grid-cols-2 gap-2.5">
                    {mobileTiles.map((tile) => {
                      const Icon = tile.icon;
                      const active = pathname === tile.href;
                      return (
                        <Link
                          key={tile.href}
                          href={tile.href}
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            "flex min-h-[96px] flex-col justify-between rounded-[18px] border p-3.5 text-left transition-colors",
                            active
                              ? "border-white/[0.22] bg-white/[0.08]"
                              : "border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06]"
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <Icon
                              className={cn("h-4 w-4", tile.iconColor)}
                            />
                            {active ? (
                              <span className="h-1.5 w-1.5 rounded-full bg-[#34d399]" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5 text-white/35" />
                            )}
                          </div>
                          <div>
                            <p className="text-[13.5px] font-semibold leading-tight text-white">
                              {tile.label}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-snug text-white/45">
                              {tile.subtitle}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>

                  {/* Discord VIP Store Banner Card inside Drawer */}
                  <Link
                    href="/discord-store"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-between gap-3 rounded-[18px] border border-[#fbbf24]/25 p-3.5 text-left transition-opacity hover:opacity-95"
                    style={{
                      background:
                        "linear-gradient(135deg, rgba(251,191,36,0.11) 0%, rgba(16,14,10,0.85) 55%, rgba(10,12,18,0.9) 100%)",
                    }}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Crown className="h-4 w-4 shrink-0 text-[#fbbf24]" />
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-semibold leading-tight text-white">
                          Discord Store &amp; Bot
                        </p>
                        <p className="mt-0.5 truncate text-[11px] leading-snug text-[#fde68a]/70">
                          {t("7 phòng Gian Hàng · VIP", "7 Rooms · VIP Perks")}
                        </p>
                      </div>
                    </div>
                    <span
                      className="inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold text-[#070a12]"
                      style={{
                        backgroundImage: "linear-gradient(#f8fafc, #dbe6f5)",
                      }}
                    >
                      <span>{t("Xem", "Open")}</span>
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  </Link>

                  {/* Language & Currency Switcher */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setLocale(locale === "vi" ? "en" : "vi")}
                      className="h-9 rounded-[14px] border border-white/[0.08] bg-white/[0.03] text-[12px] font-semibold text-white/80"
                    >
                      {locale === "vi" ? "Ngôn ngữ: Tiếng Việt" : "Lang: English"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCurrency(currency === "VND" ? "USD" : "VND")
                      }
                      className="h-9 rounded-[14px] border border-white/[0.08] bg-white/[0.03] text-[12px] font-semibold text-[#FDA4AF]"
                    >
                      {currency === "VND" ? "Tiền tệ: ₫ VNĐ" : "Currency: $ USD"}
                    </button>
                  </div>

                  {/* Bottom 3 quick links */}
                  <div className="grid grid-cols-3 gap-2">
                    <Link
                      href="/"
                      onClick={() => setMobileOpen(false)}
                      className="flex h-10 items-center justify-center gap-1.5 rounded-[14px] border border-white/[0.08] bg-white/[0.04] text-[12px] font-medium text-white/85"
                    >
                      <Home className="h-3.5 w-3.5" />
                      <span>{t("Trang chủ", "Home")}</span>
                    </Link>
                    <Link
                      href="/#contact"
                      onClick={() => setMobileOpen(false)}
                      className="flex h-10 items-center justify-center gap-1.5 rounded-[14px] border border-white/[0.08] bg-white/[0.04] text-[12px] font-medium text-white/85"
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>{t("Đội ngũ", "Team")}</span>
                    </Link>
                    <Link
                      href={session?.user ? "/dashboard" : "/auth/signin"}
                      onClick={() => setMobileOpen(false)}
                      className="flex h-10 items-center justify-center gap-1.5 rounded-[14px] border border-white/[0.14] bg-white/[0.08] text-[12px] font-semibold text-white"
                    >
                      <User className="h-3.5 w-3.5" />
                      <span>
                        {session?.user
                          ? t("Tài khoản", "Account")
                          : t("Đăng nhập", "Log in")}
                      </span>
                    </Link>
                  </div>
                </nav>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </header>

      {/* Auto top spacer on inner pages so fixed Wats navbar never overlaps non-hero content */}
      {!isHome && <div className="h-20 md:h-24" aria-hidden="true" />}
    </>
  );
}
