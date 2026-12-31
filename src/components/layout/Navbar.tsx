"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  Globe,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  Shield,
  ShoppingCart,
  User,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useStore } from "@/components/providers/StoreProvider";
import { cn } from "@/lib/utils";

interface SearchSuggestion {
  id: string;
  slug: string;
  name: string;
  categoryName: string;
  marketplace: string;
  priceCents: number;
  isFree: boolean;
  thumbnailUrl: string;
  frameworks: string[];
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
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
    formatMoney,
    t,
  } = useStore();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  const primaryLinks = [
    { href: "/store", label: t("Gian Hàng", "Store") },
    { href: "/fivem", label: "FiveM" },
    { href: "/minecraft", label: "Minecraft" },
    { href: "/roblox", label: t("Cày Thuê", "Boosting") },
    { href: "/discord-store", label: "Discord" },
    { href: "/services", label: t("Dịch Vụ", "Services") },
    { href: "/support", label: t("Hỗ Trợ", "Support") },
  ];

  const allMobileLinks = [
    ...primaryLinks,
    { href: "/community", label: t("Cộng Đồng", "Community") },
  ];

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/products/search?q=${encodeURIComponent(q)}`
        );
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.suggestions || []);
        }
      } catch {
        // Ignore network abort
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (
        accountRef.current &&
        !accountRef.current.contains(e.target as Node)
      ) {
        setAccountOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    setSearchFocused(false);
    setMobileOpen(false);
    if (trimmed) {
      router.push(`/store?search=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/store");
    }
  }

  return (
    <header className="sticky top-0 z-40 w-full">
      {/* Tầng 1: Thanh tiện ích mỏng — Thông báo, Cộng đồng, Discord, Ngôn ngữ VI/EN & Tiền tệ VNĐ/USD */}
      <div className="border-b border-white/[0.06] bg-[#07060B]/95 backdrop-blur-md">
        <div className="mx-auto flex h-9 max-w-[1400px] items-center justify-between gap-4 px-4 text-[11px] sm:px-6 lg:px-8">
          {/* Bên trái: Thông báo live */}
          <div className="flex min-w-0 items-center gap-2 text-[#C8C3D4]">
            <span className="crimson-live-dot inline-flex h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF1E42]" />
            <span className="truncate">
              {siteConfig.announcementActive && siteConfig.announcementText
                ? locale === "vi"
                  ? siteConfig.announcementText
                  : "ANGELOFBKM STUDIO — 24/7 Discord Ticket Support, Auto VietQR & Instant Delivery!"
                : "ANGELOFBKM STUDIO • DREAM • CREATE • GROW"}
            </span>
          </div>

          {/* Bên phải: Cộng đồng + Discord + Chọn Ngôn ngữ & Tiền tệ */}
          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              href="/community"
              className={cn(
                "hidden items-center gap-1 whitespace-nowrap font-medium transition md:inline-flex",
                pathname === "/community"
                  ? "text-[#FDA4AF]"
                  : "text-[#9A96A6] hover:text-white"
              )}
            >
              <Users className="h-3 w-3 text-[#FF1E42]" />
              {t("Cộng Đồng", "Community")}
            </Link>

            <a
              href={siteConfig.discordInviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1 whitespace-nowrap font-semibold text-[#FDA4AF] transition hover:text-white sm:inline-flex"
            >
              <MessageSquare className="h-3 w-3 text-[#FF1E42]" />
              Discord
            </a>

            <span className="hidden h-3.5 w-px bg-white/10 sm:inline-block" />

            {/* Bộ chuyển đổi Ngôn ngữ VI / EN */}
            <div
              role="group"
              aria-label={t("Chọn ngôn ngữ", "Select language")}
              className="inline-flex items-center rounded-lg border border-white/10 bg-[#121018] p-0.5"
            >
              <Globe className="mx-1.5 hidden h-3 w-3 text-[#9A96A6] sm:block" />
              <button
                type="button"
                onClick={() => setLocale("vi")}
                className={cn(
                  "whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wide transition",
                  locale === "vi"
                    ? "bg-[#E11D48] text-white shadow-[0_0_10px_rgba(225,29,72,0.5)]"
                    : "text-[#9A96A6] hover:text-white"
                )}
              >
                VI
              </button>
              <button
                type="button"
                onClick={() => setLocale("en")}
                className={cn(
                  "whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wide transition",
                  locale === "en"
                    ? "bg-[#E11D48] text-white shadow-[0_0_10px_rgba(225,29,72,0.5)]"
                    : "text-[#9A96A6] hover:text-white"
                )}
              >
                EN
              </button>
            </div>

            {/* Bộ chuyển đổi Tiền tệ VNĐ / USD */}
            <div
              role="group"
              aria-label={t("Chọn tiền tệ", "Select currency")}
              className="inline-flex items-center rounded-lg border border-white/10 bg-[#121018] p-0.5"
            >
              <button
                type="button"
                onClick={() => setCurrency("VND")}
                className={cn(
                  "whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wide transition",
                  currency === "VND"
                    ? "bg-[#E11D48] text-white shadow-[0_0_10px_rgba(225,29,72,0.5)]"
                    : "text-[#9A96A6] hover:text-white"
                )}
              >
                ₫ VNĐ
              </button>
              <button
                type="button"
                onClick={() => setCurrency("USD")}
                className={cn(
                  "whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wide transition",
                  currency === "USD"
                    ? "bg-[#E11D48] text-white shadow-[0_0_10px_rgba(225,29,72,0.5)]"
                    : "text-[#9A96A6] hover:text-white"
                )}
              >
                $ USD
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tầng 2: Thanh điều hướng chính kính mờ — 100% 1 dòng, rộng rãi, không bao giờ rớt dòng */}
      <div
        className={cn(
          "vault-glass border-b transition-all duration-300",
          scrolled
            ? "border-[#E11D48]/30 shadow-[0_12px_36px_-14px_rgba(225,29,72,0.38)]"
            : "border-white/[0.08]"
        )}
      >
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Logo + Menu điều hướng */}
          <div className="flex min-w-0 items-center gap-5 xl:gap-7">
            <div className="shrink-0">
              <BrandLogo />
            </div>

            <nav
              aria-label={t("Điều hướng chính", "Main navigation")}
              className="hidden items-center gap-1 lg:flex"
            >
              {primaryLinks.map((link) => {
                const active =
                  pathname === link.href ||
                  (link.href !== "/" && pathname.startsWith(`${link.href}/`));
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn(
                      "whitespace-nowrap rounded-xl px-3 py-2 text-[13px] font-semibold transition duration-200",
                      active
                        ? "bg-[#E11D48]/18 text-white ring-1 ring-[#E11D48]/45 shadow-[0_0_16px_rgba(225,29,72,0.18)]"
                        : "text-[#A7A2B4] hover:bg-white/[0.06] hover:text-white"
                    )}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Tìm kiếm & Nhóm nút thao tác bên phải */}
          <div className="flex shrink-0 items-center gap-2">
            {/* Ô tìm kiếm gọn gàng, tự mở rộng khi focus */}
            <div
              ref={searchRef}
              className="relative hidden md:block"
            >
              <form onSubmit={handleSearchSubmit}>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9A96A6]" />
                <input
                  type="search"
                  value={query}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t(
                    "Tìm script, modpack...",
                    "Search scripts, packs..."
                  )}
                  aria-label={t("Tìm kiếm sản phẩm", "Search products")}
                  className="h-9 w-44 rounded-xl border border-white/10 bg-[#07060B]/90 pl-9 pr-3 text-xs text-white placeholder-[#8D889B] transition-all duration-200 focus:w-64 focus:border-[#E11D48] focus:outline-none focus:ring-2 focus:ring-[#E11D48]/25 xl:w-56"
                />
              </form>

              {searchFocused && query.trim().length > 0 && (
                <div className="absolute right-0 top-11 z-50 w-96 overflow-hidden rounded-2xl border border-white/10 bg-[#0E0C12] shadow-2xl">
                  {suggestions.length > 0 ? (
                    <ul className="divide-y divide-white/[0.05]">
                      {suggestions.map((item) => (
                        <li key={item.id}>
                          <Link
                            href={`/product/${item.slug}`}
                            onClick={() => {
                              setSearchFocused(false);
                              setQuery("");
                            }}
                            className="flex items-center gap-3 p-3 transition hover:bg-white/[0.04]"
                          >
                            <div className="relative h-11 w-16 shrink-0 overflow-hidden rounded-lg bg-[#141118]">
                              <Image
                                src={item.thumbnailUrl}
                                alt={item.name}
                                fill
                                sizes="64px"
                                className="object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-white">
                                {item.name}
                              </p>
                              <p className="mt-0.5 text-[11px] text-[#9A96A6]">
                                {item.categoryName}
                                {item.frameworks.length > 0
                                  ? ` • ${item.frameworks.join(", ")}`
                                  : ""}
                              </p>
                            </div>
                            <span className="shrink-0 text-xs font-bold text-[#FDA4AF]">
                              {formatMoney(item.priceCents, {
                                isFree: item.isFree,
                              })}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="p-4 text-center text-xs text-[#9A96A6]">
                      {t(
                        `Không có gợi ý cho "${query}". Nhấn Enter để tìm toàn bộ gian hàng.`,
                        `No quick matches for "${query}". Press Enter to search the full store.`
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleSearchSubmit}
                    className="flex w-full items-center justify-center border-t border-white/[0.07] bg-[#141118] px-4 py-2.5 text-xs font-semibold text-[#FDA4AF] hover:text-white"
                  >
                    {t(
                      `Xem tất cả kết quả cho "${query}"`,
                      `View all results for "${query}"`
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Yêu thích */}
            <Link
              href="/dashboard?tab=wishlist"
              aria-label={t("Danh sách yêu thích", "Wishlist")}
              className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#141118] text-[#A7A2B4] transition hover:border-[#E11D48]/50 hover:text-white"
            >
              <Heart className="h-4 w-4" />
              {wishlistIds.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            {/* Giỏ hàng */}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={t("Mở giỏ hàng", "Open cart")}
              className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#141118] text-[#A7A2B4] transition hover:border-[#E11D48]/50 hover:text-white"
            >
              <ShoppingCart className="h-4 w-4" />
              {cartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E11D48] px-1 text-[10px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Tài khoản / Đăng nhập (1 dòng gọn gàng, không bao giờ rớt dòng) */}
            {session?.user ? (
              <div ref={accountRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setAccountOpen((o) => !o)}
                  className="flex h-9 items-center gap-2 whitespace-nowrap rounded-xl border border-white/10 bg-[#141118] px-2.5 text-xs font-semibold text-white transition hover:border-[#E11D48]/50"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#E11D48]/20 text-[#FDA4AF]">
                    <User className="h-3.5 w-3.5" />
                  </span>
                  <span className="hidden max-w-24 truncate sm:inline">
                    {session.user.discordUsername ||
                      session.user.name ||
                      t("Tài khoản", "Account")}
                  </span>
                </button>

                {accountOpen && (
                  <div className="absolute right-0 top-11 z-50 w-56 overflow-hidden rounded-2xl border border-white/10 bg-[#0E0C12] p-1.5 shadow-2xl">
                    <div className="border-b border-white/[0.06] px-3 py-2">
                      <p className="truncate text-xs font-semibold text-white">
                        {session.user.name || t("Thành viên", "Member")}
                      </p>
                      <p className="truncate text-[11px] text-[#9A96A6]">
                        {session.user.email}
                      </p>
                    </div>
                    <Link
                      href="/dashboard"
                      onClick={() => setAccountOpen(false)}
                      className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#E5E0EC] hover:bg-white/[0.05] hover:text-white"
                    >
                      <LayoutDashboard className="h-4 w-4 text-[#FF1E42]" />
                      {t("Trang Tài Khoản", "User Dashboard")}
                    </Link>
                    {session.user.role === "ADMIN" && (
                      <Link
                        href="/admin"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#FDA4AF] hover:bg-[#E11D48]/15"
                      >
                        <Shield className="h-4 w-4 text-[#FF1E42]" />
                        {t("Bảng Quản Trị (Admin)", "Admin Console")}
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => signOut({ callbackUrl: "/" })}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-red-400 hover:bg-red-500/10"
                    >
                      <LogOut className="h-4 w-4" />
                      {t("Đăng Xuất", "Sign Out")}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/auth/signin"
                className="btn-crimson-glow hidden h-9 shrink-0 items-center whitespace-nowrap rounded-xl px-4 text-xs font-bold text-white sm:inline-flex"
              >
                {t("Đăng Nhập", "Sign In")}
              </Link>
            )}

            {/* Nút Menu Mobile */}
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label={t("Mở menu", "Toggle menu")}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#141118] text-white lg:hidden"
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

      {/* Menu Mobile Drawer */}
      {mobileOpen && (
        <div className="border-b border-white/10 bg-[#0E0C12] px-4 py-4 lg:hidden">
          <form onSubmit={handleSearchSubmit} className="relative mb-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A96A6]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(
                "Tìm FiveM, Minecraft, Cày Thuê...",
                "Search FiveM, Minecraft, Services..."
              )}
              className="h-10 w-full rounded-xl border border-white/10 bg-[#060609] pl-9 pr-3 text-sm text-white placeholder-[#9A96A6] focus:border-[#E11D48] focus:outline-none"
            />
          </form>

          {/* Chuyển đổi ngôn ngữ & tiền tệ trên Mobile */}
          <div className="mb-4 grid grid-cols-2 gap-2">
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#141118] p-1">
              <button
                type="button"
                onClick={() => setLocale("vi")}
                className={cn(
                  "flex-1 rounded-lg py-1.5 text-xs font-bold transition",
                  locale === "vi"
                    ? "bg-[#E11D48] text-white"
                    : "text-[#9A96A6]"
                )}
              >
                Tiếng Việt
              </button>
              <button
                type="button"
                onClick={() => setLocale("en")}
                className={cn(
                  "flex-1 rounded-lg py-1.5 text-xs font-bold transition",
                  locale === "en"
                    ? "bg-[#E11D48] text-white"
                    : "text-[#9A96A6]"
                )}
              >
                English
              </button>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#141118] p-1">
              <button
                type="button"
                onClick={() => setCurrency("VND")}
                className={cn(
                  "flex-1 rounded-lg py-1.5 text-xs font-bold transition",
                  currency === "VND"
                    ? "bg-[#E11D48] text-white"
                    : "text-[#9A96A6]"
                )}
              >
                ₫ VNĐ
              </button>
              <button
                type="button"
                onClick={() => setCurrency("USD")}
                className={cn(
                  "flex-1 rounded-lg py-1.5 text-xs font-bold transition",
                  currency === "USD"
                    ? "bg-[#E11D48] text-white"
                    : "text-[#9A96A6]"
                )}
              >
                $ USD
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {allMobileLinks.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition",
                    active
                      ? "bg-[#E11D48]/20 text-white ring-1 ring-[#E11D48]/40"
                      : "bg-[#141118] text-[#9A96A6] hover:text-white"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>
          <div className="mt-4 flex gap-2 border-t border-white/[0.07] pt-4">
            <Link
              href={session?.user ? "/dashboard" : "/auth/signin"}
              onClick={() => setMobileOpen(false)}
              className="btn-crimson-glow flex-1 whitespace-nowrap rounded-xl py-2.5 text-center text-sm font-bold text-white"
            >
              {session?.user
                ? t("Tài Khoản", "Account")
                : t("Đăng Nhập / Đăng Ký", "Sign In / Sign Up")}
            </Link>
            <a
              href={siteConfig.discordInviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 whitespace-nowrap rounded-xl border border-[#E11D48]/40 bg-[#E11D48]/15 py-2.5 text-center text-sm font-semibold text-[#FECDD3]"
            >
              {t("Vào Discord", "Join Discord")}
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
