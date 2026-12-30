import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms of Service for ANGELOFKBM STORE digital products and studio services.",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-white/[0.08] bg-[#11131B] p-8 sm:p-10">
        <h1 className="font-display text-3xl font-bold text-white">
          Terms of Service
        </h1>
        <p className="mt-2 text-xs text-[#9295A5]">
          Effective Date: December 2026 • ANGELOFKBM STORE
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#B4B7C7]">
          <section>
            <h2 className="font-display text-lg font-bold text-white">
              1. Digital Licensing &amp; Usage
            </h2>
            <p className="mt-2">
              Each digital release (FiveM scripts, MLOs, vehicles, EUP,
              Minecraft modpacks, plugins, shaders, or Discord bots) grants a
              non-exclusive license for your server or community unless
              explicitly commissioned as exclusive custom development.
              Redistribution, reselling, or leaking purchased files is strictly
              prohibited.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-bold text-white">
              2. Payment Verification
            </h2>
            <p className="mt-2">
              Orders placed via Manual Bank Transfer or Discord Store Ticket
              remain in PENDING status until verified by ANGELOFKBM STORE staff
              or an authorized signed payment webhook. Digital download
              entitlements unlock strictly after verified payment confirmation.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-bold text-white">
              3. Roblox Services Safety Conduct
            </h2>
            <p className="mt-2">
              All Roblox leveling, quest completion, grinding, and progression
              services operate exclusively via live co-op gameplay in private
              servers. ANGELOFKBM STORE never requests, collects, or stores
              Roblox passwords, 2FA recovery codes, or authentication cookies.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-bold text-white">
              4. Trademarks
            </h2>
            <p className="mt-2">
              ANGELOFKBM STORE is an independent studio and marketplace and is
              not affiliated with Rockstar Games, Cfx.re, Mojang AB, Roblox
              Corporation, or Discord Inc.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
