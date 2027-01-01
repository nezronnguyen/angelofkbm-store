import {
  getProducts,
  getPublicSiteConfig,
} from "@/lib/data/marketplace";
import {
  getDiscordGuildStats,
  getDiscordTeamMembers,
} from "@/lib/discord/studio";
import { StudioHero } from "@/components/home/StudioHero";
import {
  WatsContactAndTeamSection,
  WatsFaqSection,
  WatsFeaturedReleases,
} from "@/components/home/WatsHomeSections";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [allProducts, siteConfig, teamMembers, guildStats] = await Promise.all([
    getProducts({ sort: "newest" }),
    getPublicSiteConfig(),
    getDiscordTeamMembers(),
    getDiscordGuildStats(),
  ]);

  return (
    <div className="bg-black">
      {/* ================= 1. HERO CHÍNH — 100% SƯỜN WATS STUDIO ================= */}
      <StudioHero
        guildStats={guildStats}
        discordInviteUrl={siteConfig.discordInviteUrl}
        totalProducts={allProducts.length}
      />

      {/* ================= 2. SẢN PHẨM NỔI BẬT (01, 02, 03) — 100% SƯỜN WATS STUDIO ================= */}
      <WatsFeaturedReleases products={allProducts} />

      {/* ================= 3. LIÊN HỆ & ĐỘI NGŨ DISCORD — 100% SƯỜN WATS STUDIO ================= */}
      <WatsContactAndTeamSection
        members={teamMembers}
        guildStats={guildStats}
        discordInviteUrl={siteConfig.discordInviteUrl}
      />

      {/* ================= 4. CÂU HỎI THƯỜNG GẶP (FAQ) — 100% SƯỜN WATS STUDIO ================= */}
      <WatsFaqSection discordInviteUrl={siteConfig.discordInviteUrl} />
    </div>
  );
}
