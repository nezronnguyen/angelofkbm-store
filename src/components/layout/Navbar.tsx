"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  Shield,
  ShoppingCart,
  User,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useStore } from "@/components/providers/StoreProvider";
import { cn, formatPrice } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/store", label: "Gian Hàng" },
  { href: "/fivem", label: "FiveM" },
  { href: "/minecraft", label: "Minecraft" },
  { href: "/roblox", label: "Cày Thuê" },
  { href: "/discord-store", label: "Discord Store" },
  { href: "/services", label: "Dịch Vụ" },
  { href: "/community", label: "Cộng Đồng" },
  { href: "/support", label: "Hỗ Trợ" },
];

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
  const { cartCount, wishlistIds, setCartOpen, siteConfig } = useStore();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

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
      {/* Thanh thông báo trên cùng */}
      {siteConfig.announcementActive &&
        siteConfig.announcementText &&
        !bannerDismissed && (
          <div className="border-b border-[#E11D48]/25 bg-[#0E0C12] px-4 py-2 text-xs text-[#E5E0EC]">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 truncate">
                <span className="crimson-live-dot inline-flex h-2 w-2 shrink-0 rounded-full bg-[#FF1E42]" />
                <span className="truncate">{siteConfig.announcementText}</span>
              </div>
              <button
                type="button"
                aria-label="Đóng thông báo"
                onClick={() => setBannerDismissed(true)}
                className="shrink-0 text-[#9A96A6] transition hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

      {/* Header chính hiệu ứng kính mờ */}
      <div className="vault-glass border-b border-white/[0.08]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <BrandLogo />
            <nav
              aria-label="Điều hướng chính"
              className="hidden items-center gap-1 xl:flex"
            >
              {NAV_LINKS.map((link) => {
                const active =
                  pathname === link.href ||
                  (link.href !== "/" && pathname.startsWith(`${link.href}/`));
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn(
                      "rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition",
                      active
                        ? "bg-[#E11D48]/18 text-white ring-1 ring-[#E11D48]/45"
                        : "text-[#9A96A6] hover:bg-white/[0.05] hover:text-white"
                    )}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Tìm kiếm & Thao tác */}
          <div className="flex items-center gap-2.5">
            <div ref={searchRef} className="relative hidden w-56 md:block lg:w-64">
              <form onSubmit={handleSearchSubmit}>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A96A6]" />
                <input
                  type="search"
                  value={query}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Tìm script, launcher, modpack..."
                  aria-label="Tìm kiếm sản phẩm"
                  className="h-9 w-full rounded-xl border border-white/10 bg-[#060609]/90 pl-9 pr-3 text-xs text-white placeholder-[#9A96A6] transition focus:border-[#E11D48] focus:outline-none focus:ring-2 focus:ring-[#E11D48]/25"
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
                              {formatPrice(item.priceCents, item.isFree)}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="p-4 text-center text-xs text-[#9A96A6]">
                      Không tìm thấy gợi ý cho &ldquo;{query}&rdquo;. Nhấn Enter
                      để tìm toàn bộ gian hàng.
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleSearchSubmit}
                    className="flex w-full items-center justify-center border-t border-white/[0.07] bg-[#141118] px-4 py-2.5 text-xs font-semibold text-[#FDA4AF] hover:text-white"
                  >
                    Xem tất cả kết quả cho &ldquo;{query}&rdquo;
                  </button>
                </div>
              )}
            </div>

            {/* Nút Discord */}
            <a
              href={siteConfig.discordInviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Tham gia Server Discord ANGELOFBKM STUDIO"
              className="hidden h-9 items-center gap-1.5 rounded-xl border border-[#E11D48]/35 bg-[#E11D48]/12 px-3 text-xs font-semibold text-[#FECDD3] transition hover:bg-[#E11D48]/25 sm:inline-flex"
            >
              <MessageSquare className="h-3.5 w-3.5 text-[#FF1E42]" />
              <span className="hidden lg:inline">Discord</span>
            </a>

            {/* Yêu thích */}
            <Link
              href="/dashboard?tab=wishlist"
              aria-label="Danh sách yêu thích"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#141118] text-[#9A96A6] transition hover:border-[#E11D48]/50 hover:text-white"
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
              aria-label="Mở giỏ hàng"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#141118] text-[#9A96A6] transition hover:border-[#E11D48]/50 hover:text-white"
            >
              <ShoppingCart className="h-4 w-4" />
              {cartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E11D48] px-1 text-[10px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Tài khoản / Đăng nhập */}
            {session?.user ? (
              <div ref={accountRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAccountOpen((o) => !o)}
                  className="flex h-9 items-center gap-2 rounded-xl border border-white/10 bg-[#141118] px-2.5 text-xs font-semibold text-white transition hover:border-[#E11D48]/50"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#E11D48]/20 text-[#FDA4AF]">
                    <User className="h-3.5 w-3.5" />
                  </span>
                  <span className="hidden max-w-24 truncate sm:inline">
                    {session.user.discordUsername ||
                      session.user.name ||
                      "Tài khoản"}
                  </span>
                </button>

                {accountOpen && (
                  <div className="absolute right-0 top-11 z-50 w-56 overflow-hidden rounded-2xl border border-white/10 bg-[#0E0C12] p-1.5 shadow-2xl">
                    <div className="border-b border-white/[0.06] px-3 py-2">
                      <p className="truncate text-xs font-semibold text-white">
                        {session.user.name || "Thành viên"}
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
                      Trang Tài Khoản
                    </Link>
                    {session.user.role === "ADMIN" && (
                      <Link
                        href="/admin"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#FDA4AF] hover:bg-[#E11D48]/15"
                      >
                        <Shield className="h-4 w-4 text-[#FF1E42]" />
                        Bảng Quản Trị (Admin)
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => signOut({ callbackUrl: "/" })}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-red-400 hover:bg-red-500/10"
                    >
                      <LogOut className="h-4 w-4" />
                      Đăng Xuất
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/auth/signin"
                className="btn-crimson-glow hidden h-9 items-center rounded-xl px-4 text-xs font-bold text-white sm:inline-flex"
              >
                Đăng Nhập
              </Link>
            )}

            {/* Menu Mobile */}
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Mở menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#141118] text-white xl:hidden"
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
        <div className="border-b border-white/10 bg-[#0E0C12] px-4 py-4 xl:hidden">
          <form onSubmit={handleSearchSubmit} className="relative mb-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A96A6]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm FiveM, Minecraft, Cày Thuê..."
              className="h-10 w-full rounded-xl border border-white/10 bg-[#060609] pl-9 pr-3 text-sm text-white placeholder-[#9A96A6] focus:border-[#E11D48] focus:outline-none"
            />
          </form>
          <div className="grid grid-cols-2 gap-1.5">
            {NAV_LINKS.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "rounded-xl px-3 py-2.5 text-sm font-medium transition",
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
              className="btn-crimson-glow flex-1 rounded-xl py-2.5 text-center text-sm font-bold text-white"
            >
              {session?.user ? "Tài Khoản" : "Đăng Nhập / Đăng Ký"}
            </Link>
            <a
              href={siteConfig.discordInviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 rounded-xl border border-[#E11D48]/40 bg-[#E11D48]/15 py-2.5 text-center text-sm font-semibold text-[#FECDD3]"
            >
              Vào Discord
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
