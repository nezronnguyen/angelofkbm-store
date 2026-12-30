import Link from "next/link";
import { ArrowUpRight, MessageSquare, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import type { PublicSiteConfig } from "@/types/marketplace";

export function Footer({ siteConfig }: { siteConfig: PublicSiteConfig }) {
  return (
    <footer className="mt-24 border-t border-white/[0.07] bg-[#0B0D14]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="lg:col-span-4">
            <BrandLogo />
            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-[#8B5CF6]">
              {siteConfig.slogan}
            </p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#9295A5]">
              Premium multi-category gaming marketplace engineering FiveM
              resources, Minecraft modpacks & setups, zero-password Roblox
              co-op services, and Discord-integrated studio systems.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <a
                href={siteConfig.discordInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#5558E6]"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Join Official Discord
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              <Link
                href="/support"
                className="inline-flex items-center rounded-xl border border-white/10 bg-[#171923] px-4 py-2 text-xs font-semibold text-white transition hover:border-[#8B5CF6]/50"
              >
                Support Center
              </Link>
            </div>
          </div>

          {/* Marketplaces */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
              Marketplace
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#9295A5]">
              <li>
                <Link href="/store" className="hover:text-white">
                  All Products
                </Link>
              </li>
              <li>
                <Link href="/fivem" className="hover:text-white">
                  FiveM Resources
                </Link>
              </li>
              <li>
                <Link href="/minecraft" className="hover:text-white">
                  Minecraft Assets
                </Link>
              </li>
              <li>
                <Link href="/roblox" className="hover:text-white">
                  Roblox Services
                </Link>
              </li>
              <li>
                <Link href="/discord-store" className="hover:text-white">
                  Discord Store
                </Link>
              </li>
            </ul>
          </div>

          {/* Studio & Community */}
          <div className="lg:col-span-3">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
              Studio & Account
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#9295A5]">
              <li>
                <Link href="/services" className="hover:text-white">
                  Custom Development
                </Link>
              </li>
              <li>
                <Link href="/community" className="hover:text-white">
                  Discord Community
                </Link>
              </li>
              <li>
                <Link href="/support" className="hover:text-white">
                  Help Center & Tickets
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-white">
                  User Dashboard
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-white">
                  Admin Console
                </Link>
              </li>
            </ul>
          </div>

          {/* Trust & Legal */}
          <div className="lg:col-span-3">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
              Policies & Safety
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#9295A5]">
              <li>
                <Link href="/legal/terms" className="hover:text-white">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/legal/privacy" className="hover:text-white">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/legal/refunds" className="hover:text-white">
                  Digital Delivery & Refunds
                </Link>
              </li>
            </ul>

            <div className="mt-5 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                Zero-Credential Guarantee
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[#9295A5]">
                ANGELOFKBM STORE never requests or stores Roblox passwords or
                authentication cookies.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/[0.07] pt-6 text-xs text-[#9295A5] sm:flex-row">
          <p>
            © {new Date().getFullYear()} ANGELOFKBM STORE. All rights reserved.
          </p>
          <p className="text-center sm:text-right">
            Not affiliated with Rockstar Games, Cfx.re, Mojang AB, Roblox Corp,
            or Discord Inc.
          </p>
        </div>
      </div>
    </footer>
  );
}
