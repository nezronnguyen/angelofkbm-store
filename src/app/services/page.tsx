import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Blocks,
  Code2,
  Cpu,
  Gamepad2,
  MessageSquare,
  Server,
  Wrench,
} from "lucide-react";
import { getProducts, getPublicSiteConfig } from "@/lib/data/marketplace";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { ServiceRequestForm } from "@/components/services/ServiceRequestForm";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Custom Gaming Development & Studio Services",
  description:
    "Commission FiveM server development, custom Lua/TypeScript FiveM scripts, Minecraft server setups, custom Java mods, Roblox co-op services, and bespoke gaming platforms.",
};

const SERVICE_TRACKS = [
  {
    icon: Server,
    title: "FiveM Server Development",
    desc: "Full QBOX, QBCore, or ESX city architecture, economy sheets, dark NUI suite, security hardening, and VPS deployment.",
    href: "/product/custom-fivem-server-development-service",
    priceLabel: "From $249",
  },
  {
    icon: Code2,
    title: "FiveM Custom Scripts",
    desc: "Exclusive Lua, TypeScript, and React NUI gameplay mechanics built from scratch with unencrypted source handoff.",
    href: "/product/custom-fivem-script-engineering",
    priceLabel: "From $89",
  },
  {
    icon: Blocks,
    title: "Minecraft Server Setup",
    desc: "Complete Paper, Purpur, and Velocity networks with custom spawns, menus, permissions, crates, and DiscordSRV sync.",
    href: "/product/celestial-smp-network-server-setup",
    priceLabel: "From $36",
  },
  {
    icon: Wrench,
    title: "Minecraft Mod Development",
    desc: "Custom Java 21 mods & plugins for Fabric, NeoForge, Forge, Paper, and Spigot with async database storage.",
    href: "/product/custom-minecraft-mod-plugin-development",
    priceLabel: "From $75",
  },
  {
    icon: Gamepad2,
    title: "Roblox Gaming Services",
    desc: "Zero-password live co-op leveling, raid carries, dungeon grinding, and endgame progression coaching.",
    href: "/roblox",
    priceLabel: "From $15",
  },
  {
    icon: Cpu,
    title: "Custom Development",
    desc: "Branded server websites, Discord bots, launchers, and cross-game API bridges tailored to your brand.",
    href: "#request-quote",
    priceLabel: "Custom Quote",
  },
];

export default async function ServicesPage() {
  const [serviceProducts, siteConfig] = await Promise.all([
    getProducts({ marketplace: "SERVICES" }),
    getPublicSiteConfig(),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <section className="rounded-3xl border border-white/[0.08] bg-[#11131B] p-8 sm:p-10">
        <span className="inline-flex items-center rounded-full border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#C4B5FD]">
          ANGELOFKBM Engineering Studio
        </span>
        <h1 className="mt-4 font-display text-3xl font-bold text-white sm:text-4xl">
          Custom Gaming Development &amp; Studio Services
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#9295A5] sm:text-base">
          Need exclusive features that no public script offers? Work directly
          with our FiveM, Minecraft Java, Roblox, and full-stack web engineers
          with transparent milestones and private Discord preview channels.
        </p>
      </section>

      {/* 6 Core Service Tracks */}
      <section className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {SERVICE_TRACKS.map((track) => (
          <Link
            key={track.title}
            href={track.href}
            className="vault-card group flex flex-col justify-between rounded-2xl p-6"
          >
            <div>
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#8B5CF6]/15 text-[#8B5CF6] ring-1 ring-[#8B5CF6]/30">
                  <track.icon className="h-5 w-5" />
                </div>
                <span className="rounded-lg bg-[#11131B] px-2.5 py-1 text-xs font-semibold text-[#C4B5FD]">
                  {track.priceLabel}
                </span>
              </div>
              <h2 className="mt-4 font-display text-lg font-bold text-white group-hover:text-[#C4B5FD]">
                {track.title}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#9295A5]">
                {track.desc}
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#C4B5FD] group-hover:text-white">
              Explore service
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        ))}
      </section>

      {/* Orderable Service Packages */}
      {serviceProducts.length > 0 && (
        <section className="mt-16">
          <h2 className="font-display text-2xl font-bold text-white">
            Fixed-Scope Engineering Packages
          </h2>
          <p className="mt-1 text-sm text-[#9295A5]">
            Ready-to-book studio packages you can add straight to your cart.
          </p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {serviceProducts.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        </section>
      )}

      {/* Custom Commission Form */}
      <section
        id="request-quote"
        className="mt-16 grid gap-8 rounded-3xl border border-white/[0.08] bg-[#11131B] p-6 sm:p-10 lg:grid-cols-12"
      >
        <div className="lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#8B5CF6]">
            Direct Commission
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold text-white">
            Tell Us What You&apos;re Building
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#9295A5]">
            Share your framework, target player count, and feature list. Every
            custom commission includes a written specification, clear delivery
            timeline, and post-delivery bug warranty.
          </p>
          <div className="mt-6 rounded-2xl border border-[#6366F1]/30 bg-[#6366F1]/[0.08] p-4">
            <p className="text-xs font-semibold text-white">
              Prefer live discussion?
            </p>
            <p className="mt-1 text-xs text-[#B4B7C7]">
              Open a private Commission Ticket directly in our Discord server to
              share mockups and talk with our developers.
            </p>
            <a
              href={siteConfig.discordTicketUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5558E6]"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Open Discord Commission Ticket
            </a>
          </div>
        </div>
        <div className="lg:col-span-7">
          <ServiceRequestForm />
        </div>
      </section>
    </div>
  );
}
