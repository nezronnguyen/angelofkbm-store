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
import { formatDate, formatPrice } from "@/lib/utils";

export const revalidate = 60;

const FEATURED_CATEGORIES = [
  {
    name: "FiveM Resources",
    href: "/fivem",
    description: "Scripts, MLOs, Vehicles, EUP, Anticheat & QBOX / ESX / QBCore Server Bases.",
    tag: "ESX • QBCore • QBOX • OX",
    image: "/images/prod-fivem-mdt.jpg",
    icon: Code2,
  },
  {
    name: "Minecraft Assets",
    href: "/minecraft",
    description: "RPG Modpacks, Paper/Spigot Plugins, Shaders, Hub Maps & Turnkey SMP Setups.",
    tag: "Forge • Fabric • NeoForge • Paper",
    image: "/images/prod-mc-modpack.jpg",
    icon: Blocks,
  },
  {
    name: "Roblox Services",
    href: "/roblox",
    description: "Safe live co-op leveling, raids, dungeon grinding & coaching — zero passwords ever.",
    tag: "100% Co-Op Self-Play",
    image: "/images/prod-roblox-boost.jpg",
    icon: Gamepad2,
  },
  {
    name: "Discord Store",
    href: "/discord-store",
    description: "Discord-exclusive vault bundles, role-synced perks, and custom ticket bots.",
    tag: "Verified Role Sync",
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
    <div className="pb-12">
      {/* ================= HERO BANNER ================= */}
      <section className="relative overflow-hidden border-b border-white/[0.07]">
        <div className="absolute inset-0">
          <Image
            src="/branding/hero-banner.jpg"
            alt="ANGELOFKBM STORE obsidian vault backdrop"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#08090D] via-[#08090D]/88 to-[#08090D]/35" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#08090D] via-transparent to-[#08090D]/55" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-3 rounded-2xl border border-white/10 bg-[#11131B]/80 px-3.5 py-2 backdrop-blur-md">
              <BrandLogo compact asLink={false} />
              <div className="h-5 w-px bg-white/10" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C4B5FD]">
                {siteConfig.slogan}
              </span>
            </div>

            <h1 className="mt-6 font-display text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Next-Generation{" "}
              <span className="text-[#8B5CF6]">Gaming Marketplace</span> &
              Studio Vault
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#B4B7C7] sm:text-lg">
              Discover production-grade FiveM scripts & MLOs, tuned Minecraft
              modpacks & Paper setups, zero-password Roblox co-op services, and
              Discord-synced studio engineering—all engineered under{" "}
              <span className="font-semibold text-white">
                ANGELOFKBM STORE
              </span>
              .
            </p>

            {/* Primary CTAs */}
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/store"
                className="inline-flex items-center gap-2 rounded-xl bg-[#8B5CF6] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_0_28px_rgba(139,92,246,0.35)] transition hover:bg-[#7C3AED]"
              >
                Explore Store
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href={siteConfig.discordInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-[#6366F1]/45 bg-[#11131B]/85 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-md transition hover:border-[#8B5CF6] hover:bg-[#171923]"
              >
                <MessageSquare className="h-4 w-4 text-[#8B5CF6]" />
                Join Discord
                <ArrowUpRight className="h-4 w-4 text-[#9295A5]" />
              </a>
            </div>

            {/* Trust Pillars (factual engineering highlights — no fabricated stats) */}
            <div className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                {
                  icon: ShieldCheck,
                  title: "Verified Fulfillment",
                  desc: "Server-verified payments & secure downloads",
                },
                {
                  icon: Layers,
                  title: "Multi-Framework",
                  desc: "ESX, QBCore, QBOX, OX, Fabric & Paper",
                },
                {
                  icon: Ticket,
                  title: "Discord Integrated",
                  desc: "Order alerts, tickets & customer role sync",
                },
              ].map((pill) => (
                <div
                  key={pill.title}
                  className="flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-[#11131B]/75 px-3.5 py-3 backdrop-blur-md"
                >
                  <pill.icon className="mt-0.5 h-4 w-4 shrink-0 text-[#8B5CF6]" />
                  <div>
                    <p className="text-xs font-semibold text-white">
                      {pill.title}
                    </p>
                    <p className="text-[11px] text-[#9295A5]">{pill.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================= FEATURED CATEGORIES ================= */}
      <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B5CF6]">
              Browse By Ecosystem
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              Featured Categories
            </h2>
          </div>
          <Link
            href="/store"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C4B5FD] hover:text-white"
          >
            View full catalog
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
              <div className="relative mb-4 aspect-[16/9] w-full overflow-hidden rounded-xl bg-[#08090D]">
                <Image
                  src={cat.image}
                  alt={cat.name}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#171923] via-transparent to-black/25" />
                <div className="absolute left-3 top-3 flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#08090D]/80 text-[#8B5CF6] backdrop-blur-md">
                  <cat.icon className="h-4 w-4" />
                </div>
              </div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8B5CF6]">
                {cat.tag}
              </p>
              <h3 className="mt-1 font-display text-lg font-bold text-white group-hover:text-[#C4B5FD]">
                {cat.name}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9295A5]">
                {cat.description}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* ================= TRENDING PRODUCTS ================= */}
      <section className="mx-auto mt-20 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#8B5CF6]">
              <Zap className="h-3.5 w-3.5" />
              Most Demanded
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              Trending Products
            </h2>
          </div>
          <Link
            href="/store"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#11131B] px-4 py-2 text-xs font-semibold text-white transition hover:border-[#8B5CF6]/50"
          >
            Explore All
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {trendingProducts.map((product, i) => (
            <ProductCard key={product.id} product={product} index={i} />
          ))}
        </div>
      </section>

      {/* ================= LATEST RELEASES ================= */}
      <section className="mx-auto mt-20 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#6366F1]">
              <Sparkles className="h-3.5 w-3.5" />
              Fresh In The Vault
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              Latest Releases
            </h2>
          </div>
          <div className="flex gap-2">
            <Link
              href="/fivem"
              className="rounded-lg border border-white/10 bg-[#11131B] px-3 py-1.5 text-xs font-medium text-[#9295A5] hover:border-[#8B5CF6]/50 hover:text-white"
            >
              FiveM
            </Link>
            <Link
              href="/minecraft"
              className="rounded-lg border border-white/10 bg-[#11131B] px-3 py-1.5 text-xs font-medium text-[#9295A5] hover:border-[#8B5CF6]/50 hover:text-white"
            >
              Minecraft
            </Link>
            <Link
              href="/discord-store"
              className="rounded-lg border border-white/10 bg-[#11131B] px-3 py-1.5 text-xs font-medium text-[#9295A5] hover:border-[#8B5CF6]/50 hover:text-white"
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
      </section>

      {/* ================= POPULAR SERVICES ================= */}
      <section className="mx-auto mt-20 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-white/[0.07] bg-[#11131B] p-6 sm:p-8 lg:p-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#8B5CF6]">
                <Cpu className="h-3.5 w-3.5" />
                Built To Order
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
                Popular Studio & Gaming Services
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-[#9295A5]">
                From full FiveM QBOX/QBCore server architecture and Java mod
                engineering to safe private-server Roblox progression sessions.
              </p>
            </div>
            <Link
              href="/services"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#8B5CF6] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#7C3AED]"
            >
              View All Services
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-7 grid gap-5 md:grid-cols-3">
            {popularServices.map((svc) => (
              <Link
                key={svc.id}
                href={`/product/${svc.slug}`}
                className="vault-card group flex flex-col justify-between rounded-2xl p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-[#8B5CF6]/15 px-2.5 py-1 text-[11px] font-semibold text-[#C4B5FD]">
                      {svc.categoryName}
                    </span>
                    <span className="text-xs text-[#9295A5]">
                      {svc.estimatedDelivery || "Custom Timeline"}
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-lg font-bold text-white group-hover:text-[#C4B5FD]">
                    {svc.name}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#9295A5]">
                    {svc.shortDescription}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-white/[0.06] pt-4">
                  <div>
                    <span className="text-[11px] text-[#9295A5]">
                      Starting at
                    </span>
                    <p className="font-display text-lg font-bold text-white">
                      {formatPrice(svc.priceCents, svc.isFree)}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#C4B5FD] group-hover:text-white">
                    Details
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ================= DISCORD COMMUNITY BANNER ================= */}
      <section className="mx-auto mt-20 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-[#6366F1]/35 bg-[#11131B] p-8 sm:p-10 lg:p-12">
          <div className="vault-grid-bg pointer-events-none absolute inset-0 opacity-60" />
          <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6366F1]/40 bg-[#6366F1]/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#C7D2FE]">
                <MessageSquare className="h-3.5 w-3.5" />
                Official Discord Ecosystem
              </span>
              <h2 className="mt-4 font-display text-2xl font-bold text-white sm:text-3xl">
                Connect Your Discord. Unlock Instant Tickets, Drops & Role Sync.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#B4B7C7]">
                Our custom Discord Store integration links your website orders
                with real-time ticket support, verified customer roles, release
                changelogs, and exclusive Discord-only resource bundles.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a
                href={siteConfig.discordInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[#6366F1] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[#5558E6]"
              >
                <MessageSquare className="h-4 w-4" />
                Join Discord Server
              </a>
              <Link
                href="/discord-store"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#171923] px-5 py-3.5 text-sm font-semibold text-white transition hover:border-[#8B5CF6]"
              >
                Visit Discord Store
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ================= CUSTOMER REVIEWS ================= */}
      <section className="mx-auto mt-20 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8B5CF6]">
            Community Feedback
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
            Customer Reviews
          </h2>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#171923] p-5"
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
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      <BadgeCheck className="h-3 w-3" />
                      Verified
                    </span>
                  )}
                </div>
                {rev.title && (
                  <h3 className="mt-3 font-display text-sm font-semibold text-white">
                    {rev.title}
                  </h3>
                )}
                <p className="mt-1.5 text-xs leading-relaxed text-[#9295A5]">
                  &ldquo;{rev.comment}&rdquo;
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-[11px] text-[#9295A5]">
                <span className="font-semibold text-white">
                  {rev.authorName}
                </span>
                {rev.productSlug ? (
                  <Link
                    href={`/product/${rev.productSlug}`}
                    className="max-w-[160px] truncate text-[#C4B5FD] hover:underline"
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
      </section>
    </div>
  );
}
