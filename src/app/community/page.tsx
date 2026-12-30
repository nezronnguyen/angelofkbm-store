import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  Bell,
  Code2,
  Megaphone,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Ticket,
} from "lucide-react";
import { getPublicSiteConfig } from "@/lib/data/marketplace";

export const metadata: Metadata = {
  title: "Community — Discord Hub, Announcements & Changelogs",
  description:
    "Join the official ANGELOFKBM STORE Discord community for release announcements, FiveM & Minecraft changelogs, developer channels, and direct ticket support.",
};

const ANNOUNCEMENTS = [
  {
    date: "Dec 2026",
    tag: "Platform Launch",
    title: "ANGELOFKBM STORE V2 Marketplace & Discord Sync Live",
    body: "Our rebuilt multi-category gaming marketplace now supports unified filtering across FiveM (ESX/QBCore/QBOX/OX), Minecraft (Forge/Fabric/NeoForge/Paper/Spigot), zero-password Roblox co-op services, and server-verified Discord order notifications.",
  },
  {
    date: "Dec 2026",
    tag: "FiveM Release",
    title: "Vanguard MDT Pro v2.4.1 — Full QBOX & ox_lib 3.20 Bridge Update",
    body: "Added real-time multi-department dispatch filters, custom Discord arrest case webhooks, and reduced idle client resmon to 0.01ms.",
  },
  {
    date: "Dec 2026",
    tag: "Minecraft Update",
    title: "Aetherfall RPG Modpack v2.2.0 & Celestial SMP v3.0.1",
    body: "Updated server packs for Java 21 with tuned ZGC flags, balanced Void Citadel boss drops, and DiscordSRV bridge presets.",
  },
];

const CHANNELS = [
  {
    name: "#announcements",
    desc: "Official store drops, security patches, framework compatibility updates, and seasonal promo codes.",
    icon: Megaphone,
  },
  {
    name: "#changelogs",
    desc: "Detailed version diffs for FiveM scripts, MLO optimizations, Minecraft modpacks, and bot releases.",
    icon: Sparkles,
  },
  {
    name: "#store-tickets",
    desc: "Manual bank transfer verification, custom studio commissions, and post-purchase installation help.",
    icon: Ticket,
  },
  {
    name: "#dev-showcase",
    desc: "Share server screenshots, ask QBOX/ESX/Fabric integration questions, and preview upcoming studio builds.",
    icon: Code2,
  },
];

export default async function CommunityPage() {
  const siteConfig = await getPublicSiteConfig();

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-[#6366F1]/40 bg-[#11131B] p-8 sm:p-10">
        <div className="vault-grid-bg pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6366F1]/40 bg-[#6366F1]/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#C7D2FE]">
              <MessageSquare className="h-3.5 w-3.5" />
              ANGELOFKBM Community Hub
            </span>
            <h1 className="mt-4 font-display text-3xl font-bold text-white sm:text-4xl">
              Build Better Servers With Our Discord Community
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#B4B7C7]">
              Connect directly with ANGELOFKBM developers, server owners, and
              creators. Get live update alerts, access customer-only channels,
              and coordinate custom commissions or support tickets in one place.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={siteConfig.discordInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[#6366F1] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#5558E6]"
              >
                <MessageSquare className="h-4 w-4" />
                Join Official Discord
                <ArrowUpRight className="h-4 w-4" />
              </a>
              <Link
                href="/support"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#171923] px-5 py-3 text-sm font-semibold text-white transition hover:border-[#8B5CF6]"
              >
                Visit Support Center
              </Link>
            </div>
          </div>

          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#08090D]/90 p-5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C4B5FD]">
              <ShieldCheck className="h-4 w-4 text-[#8B5CF6]" />
              Customer Role Synchronization
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-[#9295A5]">
              Link your Discord account inside your{" "}
              <Link href="/dashboard" className="text-white underline">
                User Dashboard
              </Link>
              . Once an order payment is verified, our Discord integration
              automatically syncs your Customer Role and grants access to
              private release channels.
            </p>
          </div>
        </div>
      </section>

      {/* Discord Channel Directory */}
      <section className="mt-14">
        <h2 className="font-display text-2xl font-bold text-white">
          Key Discord Channels
        </h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {CHANNELS.map((ch) => (
            <div
              key={ch.name}
              className="rounded-2xl border border-white/[0.07] bg-[#171923] p-5"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8B5CF6]/15 text-[#8B5CF6]">
                <ch.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-bold text-white">
                {ch.name}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9295A5]">
                {ch.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Announcements & Updates */}
      <section className="mt-16">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-[#8B5CF6]" />
          <h2 className="font-display text-2xl font-bold text-white">
            Announcements &amp; Studio Updates
          </h2>
        </div>

        <div className="mt-6 space-y-4">
          {ANNOUNCEMENTS.map((item) => (
            <article
              key={item.title}
              className="rounded-2xl border border-white/[0.07] bg-[#11131B] p-6"
            >
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="rounded-md bg-[#8B5CF6]/15 px-2.5 py-0.5 font-semibold text-[#C4B5FD]">
                  {item.tag}
                </span>
                <span className="text-[#9295A5]">{item.date}</span>
              </div>
              <h3 className="mt-3 font-display text-lg font-bold text-white">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#9295A5]">
                {item.body}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
