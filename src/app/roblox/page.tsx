import type { Metadata } from "next";
import Link from "next/link";
import {
  BadgeCheck,
  Clock,
  Lock,
  MessageSquare,
  ShieldCheck,
  Star,
} from "lucide-react";
import {
  getCategories,
  getFeaturedReviews,
  getProducts,
  getPublicSiteConfig,
} from "@/lib/data/marketplace";
import { MarketplaceExplorer } from "@/components/marketplace/MarketplaceExplorer";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Roblox Gaming Services — Safe Co-Op Leveling, Quests & Grinding",
  description:
    "Order safe live co-op Roblox leveling, quest completion, dungeon grinding, and game progression services. ANGELOFKBM STORE never asks for or stores Roblox passwords or cookies.",
};

export default async function RobloxPage() {
  const [products, categories, reviews, siteConfig] = await Promise.all([
    getProducts({ marketplace: "ROBLOX", sort: "popular" }),
    getCategories("ROBLOX"),
    getFeaturedReviews(6),
    getPublicSiteConfig(),
  ]);

  const robloxReviews = reviews.filter(
    (r) =>
      r.productId.includes("roblox") ||
      (r.productName || "").toLowerCase().includes("roblox") ||
      (r.productName || "").toLowerCase().includes("raid")
  );
  const displayReviews =
    robloxReviews.length > 0 ? robloxReviews : reviews.slice(0, 3);

  return (
    <div className="pb-16">
      <MarketplaceExplorer
        badgeText="Roblox Gaming Services"
        title="Roblox Co-Op Services & Progression"
        subtitle="Fast, transparent leveling, quest completion, dungeon grinding, endgame progression, and custom sessions—delivered strictly via live private-server co-op play."
        products={products}
        categories={categories}
        frameworkOptions={[
          "Co-Op Private Server",
          "Co-Op Squad Carry",
          "1-on-1 Coaching + Co-Op",
        ]}
        frameworkLabel="Delivery Mode"
        accentNote={
          <div className="flex flex-col gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Zero-Password &amp; Zero-Cookie Safety Policy
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#D6D8E4]">
                  ANGELOFKBM STORE <strong>never</strong> requests, accepts, or
                  stores Roblox passwords, 2FA codes, or{" "}
                  <code className="rounded bg-black/40 px-1 py-0.5 text-[11px]">
                    .ROBLOSECURITY
                  </code>{" "}
                  cookies. Every service runs via live private-server co-op
                  invites while you remain in full control of your account.
                </p>
              </div>
            </div>
            <a
              href={siteConfig.discordTicketUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500/20 px-3.5 py-2 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-500/40 hover:bg-emerald-500/30"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Schedule in Discord
            </a>
          </div>
        }
      />

      {/* Transparent Completion & Reviews Section */}
      <section className="mx-auto mt-6 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-5 md:grid-cols-3">
          {[
            {
              icon: Lock,
              title: "No Login Sharing Ever",
              desc: "We only need your public Roblox username and Discord tag to invite you into our VIP private server.",
            },
            {
              icon: Clock,
              title: "Clear Estimated Completion",
              desc: "Every listing displays exact turnaround windows (30 mins to 24 hours) with live status updates in your ticket.",
            },
            {
              icon: MessageSquare,
              title: "Direct Discord Squad Coordination",
              desc: "Coordinate raid times, target drops, and custom progression goals directly with verified team leads.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-white/[0.07] bg-[#11131B] p-5"
            >
              <item.icon className="h-5 w-5 text-[#8B5CF6]" />
              <h3 className="mt-3 font-display text-base font-bold text-white">
                {item.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9295A5]">
                {item.desc}
              </p>
            </div>
          ))}
        </div>

        {/* Service Reviews */}
        <div className="mt-12">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#8B5CF6]">
                Player Feedback
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-white">
                Recent Service Reviews
              </h2>
            </div>
            <Link
              href="/services"
              className="text-xs font-semibold text-[#C4B5FD] hover:text-white"
            >
              Need a custom Roblox order? →
            </Link>
          </div>
          <div className="mt-5 grid gap-5 md:grid-cols-3">
            {displayReviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-2xl border border-white/[0.07] bg-[#171923] p-5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-3.5 w-3.5 ${
                          i < rev.rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-white/15"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
                    <BadgeCheck className="h-3 w-3" />
                    Verified
                  </span>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#D6D8E4]">
                  &ldquo;{rev.comment}&rdquo;
                </p>
                <p className="mt-3 text-[11px] font-semibold text-[#9295A5]">
                  — {rev.authorName}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
