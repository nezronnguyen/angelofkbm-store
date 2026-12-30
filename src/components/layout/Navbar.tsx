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
  { href: "/store", label: "Explore" },
  { href: "/fivem", label: "FiveM" },
  { href: "/minecraft", label: "Minecraft" },
  { href: "/roblox", label: "Roblox" },
  { href: "/discord-store", label: "Discord Store" },
  { href: "/services", label: "Services" },
  { href: "/community", label: "Community" },
  { href: "/support", label: "Support" },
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
      {/* Subtle Top Announcement Bar */}
      {siteConfig.announcementActive &&
        siteConfig.announcementText &&
        !bannerDismissed && (
          <div className="border-b border-[#8B5CF6]/20 bg-[#11131B] px-4 py-2 text-xs text-[#D6D8E4]">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
              <div className="flex items-center gap-2 truncate">
                <span className="inline-flex h-1.5 w-1.5 shrink-0 rounded-full bg-[#8B5CF6]" />
                <span className="truncate">{siteConfig.announcementText}</span>
              </div>
              <button
                type="button"
                aria-label="Dismiss announcement"
                onClick={() => setBannerDismissed(true)}
                className="shrink-0 text-[#9295A5] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

      {/* Main Sticky Glass Header */}
      <div className="vault-glass border-b border-white/[0.07]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <BrandLogo />
            <nav
              aria-label="Primary navigation"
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
                        ? "bg-[#8B5CF6]/15 text-white ring-1 ring-[#8B5CF6]/35"
                        : "text-[#9295A5] hover:bg-white/[0.04] hover:text-white"
                    )}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Search & Actions */}
          <div className="flex items-center gap-2.5">
            {/* Desktop Global Search with Suggestions */}
            <div ref={searchRef} className="relative hidden w-60 md:block lg:w-72">
              <form onSubmit={handleSearchSubmit}>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9295A5]" />
                <input
                  type="search"
                  value={query}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search scripts, mods, MLO..."
                  aria-label="Search marketplace"
                  className="h-9 w-full rounded-xl border border-white/10 bg-[#08090D]/90 pl-9 pr-3 text-xs text-white placeholder-[#9295A5] transition focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/25"
                />
              </form>

              {searchFocused && query.trim().length > 0 && (
                <div className="absolute right-0 top-11 z-50 w-96 overflow-hidden rounded-2xl border border-white/10 bg-[#11131B] shadow-2xl">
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
                            <div className="relative h-11 w-16 shrink-0 overflow-hidden rounded-lg bg-[#171923]">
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
                              <p className="mt-0.5 text-[11px] text-[#9295A5]">
                                {item.categoryName}
                                {item.frameworks.length > 0
                                  ? ` • ${item.frameworks.join(", ")}`
                                  : ""}
                              </p>
                            </div>
                            <span className="shrink-0 text-xs font-bold text-[#C4B5FD]">
                              {formatPrice(item.priceCents, item.isFree)}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="p-4 text-center text-xs text-[#9295A5]">
                      No instant matches for &ldquo;{query}&rdquo;. Press Enter
                      for full catalog search.
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleSearchSubmit}
                    className="flex w-full items-center justify-center border-t border-white/[0.07] bg-[#171923] px-4 py-2.5 text-xs font-semibold text-[#C4B5FD] hover:text-white"
                  >
                    View all results for &ldquo;{query}&rdquo;
                  </button>
                </div>
              )}
            </div>

            {/* Discord Link */}
            <a
              href={siteConfig.discordInviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Join ANGELOFKBM Discord"
              className="hidden h-9 items-center gap-1.5 rounded-xl border border-[#6366F1]/35 bg-[#6366F1]/12 px-3 text-xs font-semibold text-[#C7D2FE] transition hover:bg-[#6366F1]/25 sm:inline-flex"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Discord</span>
            </a>

            {/* Wishlist Shortcut */}
            <Link
              href="/dashboard?tab=wishlist"
              aria-label="Wishlist"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#171923] text-[#9295A5] transition hover:border-[#8B5CF6]/50 hover:text-white"
            >
              <Heart className="h-4 w-4" />
              {wishlistIds.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#6366F1] px-1 text-[10px] font-bold text-white">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            {/* Cart Trigger */}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label="Open cart"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#171923] text-[#9295A5] transition hover:border-[#8B5CF6]/50 hover:text-white"
            >
              <ShoppingCart className="h-4 w-4" />
              {cartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#8B5CF6] px-1 text-[10px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Account / Auth */}
            {session?.user ? (
              <div ref={accountRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAccountOpen((o) => !o)}
                  className="flex h-9 items-center gap-2 rounded-xl border border-white/10 bg-[#171923] px-2.5 text-xs font-semibold text-white transition hover:border-[#8B5CF6]/50"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#8B5CF6]/20 text-[#C4B5FD]">
                    <User className="h-3.5 w-3.5" />
                  </span>
                  <span className="hidden max-w-24 truncate sm:inline">
                    {session.user.discordUsername ||
                      session.user.name ||
                      "Account"}
                  </span>
                </button>

                {accountOpen && (
                  <div className="absolute right-0 top-11 z-50 w-56 overflow-hidden rounded-2xl border border-white/10 bg-[#11131B] p-1.5 shadow-2xl">
                    <div className="border-b border-white/[0.06] px-3 py-2">
                      <p className="truncate text-xs font-semibold text-white">
                        {session.user.name || "Member"}
                      </p>
                      <p className="truncate text-[11px] text-[#9295A5]">
                        {session.user.email}
                      </p>
                    </div>
                    <Link
                      href="/dashboard"
                      onClick={() => setAccountOpen(false)}
                      className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#D6D8E4] hover:bg-white/[0.05] hover:text-white"
                    >
                      <LayoutDashboard className="h-4 w-4 text-[#8B5CF6]" />
                      User Dashboard
                    </Link>
                    {session.user.role === "ADMIN" && (
                      <Link
                        href="/admin"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#C4B5FD] hover:bg-[#8B5CF6]/15"
                      >
                        <Shield className="h-4 w-4 text-[#8B5CF6]" />
                        Admin Panel
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => signOut({ callbackUrl: "/" })}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-red-400 hover:bg-red-500/10"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/auth/signin"
                className="hidden h-9 items-center rounded-xl bg-[#8B5CF6] px-3.5 text-xs font-semibold text-white transition hover:bg-[#7C3AED] sm:inline-flex"
              >
                Sign In
              </Link>
            )}

            {/* Mobile Hamburger */}
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#171923] text-white xl:hidden"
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

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-b border-white/10 bg-[#11131B] px-4 py-4 xl:hidden">
          <form onSubmit={handleSearchSubmit} className="relative mb-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9295A5]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search FiveM, Minecraft, Roblox..."
              className="h-10 w-full rounded-xl border border-white/10 bg-[#08090D] pl-9 pr-3 text-sm text-white placeholder-[#9295A5] focus:border-[#8B5CF6] focus:outline-none"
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
                      ? "bg-[#8B5CF6]/20 text-white"
                      : "bg-[#171923] text-[#9295A5] hover:text-white"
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
              className="flex-1 rounded-xl bg-[#8B5CF6] py-2.5 text-center text-sm font-semibold text-white"
            >
              {session?.user ? "Dashboard" : "Sign In / Register"}
            </Link>
            <a
              href={siteConfig.discordInviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 rounded-xl border border-[#6366F1]/40 bg-[#6366F1]/15 py-2.5 text-center text-sm font-semibold text-[#C7D2FE]"
            >
              Join Discord
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
