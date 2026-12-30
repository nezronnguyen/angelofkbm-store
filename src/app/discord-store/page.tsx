import type { Metadata } from "next";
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

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Discord Store — Exclusives, Bundles & Ticket Checkout",
  description:
    "Explore ANGELOFKBM Discord-exclusive products, special community offers, Discord ticket checkout instructions, and automated customer role sync.",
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
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#6366F1]/40 bg-[#11131B] p-8 sm:p-10">
        <div className="vault-grid-bg pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6366F1]/40 bg-[#6366F1]/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#C7D2FE]">
              <Crown className="h-3.5 w-3.5" />
              ANGELOFKBM Discord Store
            </span>
            <h1 className="mt-4 font-display text-3xl font-bold text-white sm:text-4xl">
              Discord-Exclusive Vault Drops &amp; Verified Ticket Store
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#B4B7C7]">
              Unlock Discord-exclusive resource bundles, automated Customer Role
              sync, regional payment verification via Discord Tickets, and
              priority engineering support directly inside our official server.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={siteConfig.discordTicketUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[#6366F1] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#5558E6]"
              >
                <Ticket className="h-4 w-4" />
                Open Discord Store Ticket
                <ArrowUpRight className="h-4 w-4" />
              </a>
              <a
                href={siteConfig.discordInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#171923] px-5 py-3 text-sm font-semibold text-white transition hover:border-[#8B5CF6]"
              >
                <MessageSquare className="h-4 w-4 text-[#8B5CF6]" />
                Join Discord Community
              </a>
            </div>
          </div>

          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#08090D]/85 p-5 backdrop-blur-md">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold text-white">
              <Bot className="h-4 w-4 text-[#8B5CF6]" />
              How Discord Store Checkout Works
            </h2>
            <ol className="mt-3.5 space-y-2.5 text-xs text-[#B4B7C7]">
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#8B5CF6]/20 font-bold text-[#C4B5FD]">
                  1
                </span>
                Link your Discord account in{" "}
                <Link href="/dashboard" className="text-[#C4B5FD] underline">
                  Dashboard
                </Link>{" "}
                or enter your Discord handle at checkout.
              </li>
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#8B5CF6]/20 font-bold text-[#C4B5FD]">
                  2
                </span>
                Place your order on the website to generate a verified{" "}
                <code className="text-white">AKBM-YYYYMMDD</code> Order ID.
              </li>
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#8B5CF6]/20 font-bold text-[#C4B5FD]">
                  3
                </span>
                Submit your Order ID in a Discord Ticket for payment
                verification, instant download unlock, and Customer Role grant.
              </li>
            </ol>
          </div>
        </div>
      </section>

      {/* Discord-Exclusive Products */}
      <section className="mt-14">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6366F1]">
              Members Only
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-white">
              Discord-Exclusive Releases
            </h2>
          </div>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {discordExclusives.map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} />
          ))}
        </div>
      </section>

      {/* Special Discounted Offers */}
      <section className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#8B5CF6]">
              Limited Time Savings
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-white">
              Special Offers &amp; Promo Codes
            </h2>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 px-3.5 py-2 text-xs text-[#C4B5FD]">
            <Gift className="h-4 w-4" />
            Use code <strong className="text-white">DISCORD10</strong> for $10
            off orders over $50
          </div>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {specialOffers.slice(0, 4).map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} />
          ))}
        </div>
      </section>

      {/* Community Free Products */}
      {freeCommunityDrops.length > 0 && (
        <section className="mt-16">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Community Releases
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-white">
              Free Community Tools &amp; Drops
            </h2>
          </div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {freeCommunityDrops.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        </section>
      )}

      {/* Security & Bot Integration Info */}
      <section className="mt-16 grid gap-5 md:grid-cols-3">
        {[
          {
            icon: ShieldCheck,
            title: "Verified Orders Only",
            desc: "Downloads and Discord roles unlock strictly after server-side payment confirmation—zero spoofed transactions.",
          },
          {
            icon: CheckCircle2,
            title: "Direct Order & Delivery Alerts",
            desc: "Receive automated Discord embeds when your order is created, verified, or delivered.",
          },
          {
            icon: Ticket,
            title: "Dedicated Ticket Fulfillment",
            desc: "Prefer bank transfer or custom setup bundles? Open a Discord ticket with your Order ID anytime.",
          },
        ].map((box) => (
          <div
            key={box.title}
            className="rounded-2xl border border-white/[0.07] bg-[#11131B] p-5"
          >
            <box.icon className="h-5 w-5 text-[#8B5CF6]" />
            <h3 className="mt-3 font-display text-base font-bold text-white">
              {box.title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#9295A5]">
              {box.desc}
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}
