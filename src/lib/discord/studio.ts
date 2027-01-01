import { formatMoney } from "@/lib/i18n";

export interface DiscordStorefrontRoom {
  key:
    | "launcher"
    | "script-other"
    | "maps-other"
    | "ui-launcher-other"
    | "minecraft-modpack"
    | "cay-thue"
    | "discord-bot";
  channelId: string;
  labelVi: string;
  labelEn: string;
  marketplace: "FIVEM" | "MINECRAFT" | "ROBLOX" | "DISCORD_STORE" | "SERVICES" | "DIGITAL";
  defaultCategorySlug: string;
}

export interface DiscordTeamMember {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  isAnimatedAvatar: boolean;
  isAdmin: boolean;
  isStaff: boolean;
  highestRoleName: string;
  highestRoleColor: string;
  highestPosition: number;
  roles: Array<{
    id: string;
    name: string;
    colorHex: string;
  }>;
}

export interface DiscordGuildStats {
  guildName: string;
  memberCount: number;
  onlineCount: number;
  connected: boolean;
}

export interface DiscordPublishResult {
  ok: boolean;
  postUrl?: string;
  roomKey?: string;
  roomName?: string;
  channelType?: number;
  error?: string;
}

export interface DiscordParsedPost {
  externalId: string;
  roomKey: DiscordStorefrontRoom["key"];
  marketplace: DiscordStorefrontRoom["marketplace"];
  name: string;
  description: string;
  priceCents: number;
  isFree: boolean;
  thumbnailUrl: string;
  galleryUrls: string[];
  discordPostUrl: string;
  createdAt: string;
}

export const DISCORD_STOREFRONT_ROOMS: DiscordStorefrontRoom[] = [
  {
    key: "launcher",
    channelId: process.env.DISCORD_ROOM_LAUNCHER_ID?.trim() || "1587894041910059242",
    labelVi: "📁 LAUNCHER",
    labelEn: "📁 LAUNCHER",
    marketplace: "FIVEM",
    defaultCategorySlug: "fivem-launchers",
  },
  {
    key: "script-other",
    channelId: process.env.DISCORD_ROOM_SCRIPT_OTHER_ID?.trim() || "1587893706483171519",
    labelVi: "📁 SCRIPT-OTHER",
    labelEn: "📁 SCRIPT-OTHER",
    marketplace: "FIVEM",
    defaultCategorySlug: "fivem-scripts",
  },
  {
    key: "maps-other",
    channelId: process.env.DISCORD_ROOM_MAPS_OTHER_ID?.trim() || "1587893843167023145",
    labelVi: "📁 MAPS-OTHER",
    labelEn: "📁 MAPS-OTHER",
    marketplace: "FIVEM",
    defaultCategorySlug: "fivem-mlo",
  },
  {
    key: "ui-launcher-other",
    channelId:
      process.env.DISCORD_ROOM_UI_LAUNCHER_OTHER_ID?.trim() || "1587894077624557870",
    labelVi: "📁 UI-LAUNCHER-OTHER",
    labelEn: "📁 UI-LAUNCHER-OTHER",
    marketplace: "FIVEM",
    defaultCategorySlug: "fivem-ui-launcher",
  },
  {
    key: "minecraft-modpack",
    channelId:
      process.env.DISCORD_ROOM_MINECRAFT_MODPACK_ID?.trim() || "1587894365999603732",
    labelVi: "📁 MINECRAFT-MODPACK",
    labelEn: "📁 MINECRAFT-MODPACK",
    marketplace: "MINECRAFT",
    defaultCategorySlug: "minecraft-modpacks",
  },
  {
    key: "cay-thue",
    channelId: process.env.DISCORD_ROOM_CAY_THUE_ID?.trim() || "1587894251948081305",
    labelVi: "🎮 CÀY-THUÊ",
    labelEn: "🎮 BOOSTING",
    marketplace: "ROBLOX",
    defaultCategorySlug: "roblox-leveling",
  },
  {
    key: "discord-bot",
    channelId: process.env.DISCORD_ROOM_DISCORD_BOT_ID?.trim() || "1587895843510296587",
    labelVi: "📁 DISCORD-BOT",
    labelEn: "📁 DISCORD-BOT",
    marketplace: "DISCORD_STORE",
    defaultCategorySlug: "discord-exclusive-products",
  },
];

function getBotHeaders(): Record<string, string> | null {
  const token = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!token) return null;
  return {
    Authorization: `Bot ${token}`,
    "Content-Type": "application/json",
  };
}

function getGuildId(): string | null {
  return process.env.DISCORD_GUILD_ID?.trim() || null;
}

function getSiteOrigin(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "https://angelofkbm-store.vercel.app")
  ).replace(/\/$/, "");
}

function toAbsoluteUrl(url?: string | null): string | null {
  if (!url?.trim()) return null;
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${getSiteOrigin()}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
}

export function resolveDiscordRoom(params: {
  roomKey?: string | null;
  marketplace?: string;
  categorySlug?: string;
  name?: string;
}): DiscordStorefrontRoom {
  if (params.roomKey && params.roomKey !== "auto") {
    const exact = DISCORD_STOREFRONT_ROOMS.find((r) => r.key === params.roomKey);
    if (exact) return exact;
  }

  const hint = `${params.categorySlug || ""} ${params.marketplace || ""} ${params.name || ""}`.toLowerCase();
  if (hint.includes("ui") && hint.includes("launcher")) {
    return DISCORD_STOREFRONT_ROOMS.find((r) => r.key === "ui-launcher-other")!;
  }
  if (hint.includes("launcher")) {
    return DISCORD_STOREFRONT_ROOMS.find((r) => r.key === "launcher")!;
  }
  if (hint.includes("map") || hint.includes("mlo")) {
    return DISCORD_STOREFRONT_ROOMS.find((r) => r.key === "maps-other")!;
  }
  if (hint.includes("minecraft") || hint.includes("modpack") || hint.includes("mc-")) {
    return DISCORD_STOREFRONT_ROOMS.find((r) => r.key === "minecraft-modpack")!;
  }
  if (
    hint.includes("roblox") ||
    hint.includes("boost") ||
    hint.includes("cay") ||
    hint.includes("cày")
  ) {
    return DISCORD_STOREFRONT_ROOMS.find((r) => r.key === "cay-thue")!;
  }
  if (hint.includes("discord") || hint.includes("bot")) {
    return DISCORD_STOREFRONT_ROOMS.find((r) => r.key === "discord-bot")!;
  }
  return DISCORD_STOREFRONT_ROOMS.find((r) => r.key === "script-other")!;
}

/**
 * Publishes a website product DIRECTLY into the matching Discord Gian Hàng Forum/Text room
 * via Discord REST API v10 (works 24/7 on Vercel even when a local PC bot is offline).
 */
export async function publishProductDirectlyToDiscord(params: {
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  marketplace: string;
  categoryName?: string;
  categorySlug?: string;
  priceCents: number;
  isFree: boolean;
  version?: string;
  frameworks?: string[];
  thumbnailUrl?: string | null;
  galleryUrls?: string[];
  fileKey?: string | null;
  discordRoomKey?: string | null;
}): Promise<DiscordPublishResult> {
  const headers = getBotHeaders();
  const guildId = getGuildId();
  if (!headers || !guildId) {
    return {
      ok: false,
      error: "Thiếu DISCORD_BOT_TOKEN hoặc DISCORD_GUILD_ID trên máy chủ.",
    };
  }

  const room = resolveDiscordRoom({
    roomKey: params.discordRoomKey,
    marketplace: params.marketplace,
    categorySlug: params.categorySlug,
    name: params.name,
  });

  const siteOrigin = getSiteOrigin();
  const productUrl = `${siteOrigin}/product/${params.slug}`;
  const ticketUrl =
    process.env.NEXT_PUBLIC_DISCORD_TICKET_URL?.trim() ||
    process.env.NEXT_PUBLIC_DISCORD_INVITE?.trim() ||
    "https://discord.gg/angelofbkm";

  const logoUrl = `${siteOrigin}/branding/logo-rounded.png`;
  const isYt = (u?: string | null) => Boolean(u && /(youtube\.com|youtu\.be)/i.test(u));
  const bannerUrl =
    (!isYt(params.thumbnailUrl) ? toAbsoluteUrl(params.thumbnailUrl) : null) ||
    `${siteOrigin}/branding/hero-banner.webp`;
  const youtubeUrl = [params.thumbnailUrl, ...(params.galleryUrls || [])].find((u) =>
    isYt(u)
  );
  const galleryImageUrls = Array.from(
    new Set(
      [
        bannerUrl,
        ...(params.galleryUrls || [])
          .filter((u) => !isYt(u))
          .map((u) => toAbsoluteUrl(u))
          .filter((u): u is string => Boolean(u)),
      ].filter(Boolean)
    )
  ).slice(0, 4);

  const isFreeItem = params.isFree || params.priceCents <= 0;
  const hasDirectFreeLink =
    isFreeItem && Boolean(params.fileKey && /^https?:\/\//i.test(params.fileKey.trim()));
  const freeDownloadUrl = `${siteOrigin}/api/products/${encodeURIComponent(params.slug)}/download`;

  const priceText = isFreeItem
    ? hasDirectFreeLink
      ? "**MIỄN PHÍ (FREE DOWNLOAD)**"
      : "**Liên hệ Discord / Miễn phí**"
    : `**${formatMoney(params.priceCents, "VND", "vi")}** (${formatMoney(params.priceCents, "USD", "en")})`;

  const shortPriceTag = isFreeItem
    ? hasDirectFreeLink
      ? "FREE"
      : "Liên hệ Discord"
    : formatMoney(params.priceCents, "VND", "vi");

  const descBody = [
    params.shortDescription || params.description.slice(0, 400),
    params.description && params.description !== params.shortDescription
      ? params.description.slice(0, 750)
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const infoLines = [
    `💰 **Giá bán:** ${priceText}`,
    `📂 **Gian hàng:** ${params.categoryName || room.labelVi}`,
    `⚙️ **Hỗ trợ:** ${
      params.frameworks && params.frameworks.length > 0
        ? params.frameworks.join(", ")
        : "Đa nền tảng"
    }`,
    `🏷️ **Phiên bản:** v${params.version || "1.0.0"}`,
    youtubeUrl ? `🎬 **Video Demo:** ${youtubeUrl}` : "",
    hasDirectFreeLink
      ? `⬇️ **Link Tải Miễn Phí:** [Tải Xuống Ngay Qua Website](${freeDownloadUrl})`
      : "",
    `🌐 **Website:** [Xem chi tiết sản phẩm](${productUrl})`,
  ]
    .filter(Boolean)
    .join("\n");

  const bodyText = [descBody, infoLines]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 3850);

  const actionButtons: Array<Record<string, unknown>> = hasDirectFreeLink
    ? [
        {
          type: 2,
          style: 5,
          label: "Tải Xuống Miễn Phí",
          emoji: { name: "⬇️" },
          url: freeDownloadUrl,
        },
        {
          type: 2,
          style: 5,
          label: "Xem Trên Website",
          emoji: { name: "🌐" },
          url: productUrl,
        },
      ]
    : [
        {
          type: 2,
          style: 5,
          label: "Xem & Mua Trên Website",
          emoji: { name: "🌐" },
          url: productUrl,
        },
        {
          type: 2,
          style: 5,
          label: "Mở Ticket Mua Hàng",
          emoji: { name: "🎫" },
          url: ticketUrl,
        },
      ];
  if (youtubeUrl) {
    actionButtons.push({
      type: 2,
      style: 5,
      label: "Video Demo",
      emoji: { name: "🎬" },
      url: youtubeUrl,
    });
  }

  // Discord Components V2 Card (IS_COMPONENTS_V2 = 1 << 15 = 32768)
  const containerChildren: Array<Record<string, unknown>> = [
    {
      type: 9, // Section with circular logo Thumbnail accessory
      components: [
        {
          type: 10, // TextDisplay
          content: [
            `## 🔥 ${params.name.slice(0, 200)}`,
            `> 🛒 \`${(params.categoryName || room.labelVi).slice(0, 80)}\` • **v${params.version || "1.0.0"}**`,
          ].join("\n"),
        },
      ],
      accessory: {
        type: 11, // Thumbnail
        media: { url: logoUrl },
        description: "ANGELOFBKM STUDIO Logo",
      },
    },
    {
      type: 14, // Separator
      divider: true,
      spacing: 1,
    },
    {
      type: 10, // TextDisplay body + details
      content: bodyText,
    },
  ];

  if (galleryImageUrls.length > 0) {
    containerChildren.push(
      {
        type: 14, // Separator
        divider: true,
        spacing: 1,
      },
      {
        type: 12, // MediaGallery (full-width rounded studio showcase)
        items: galleryImageUrls.map((url, idx) => ({
          media: { url },
          description: `${params.name.slice(0, 160)}${idx > 0 ? ` #${idx + 1}` : ""}`,
        })),
      }
    );
  }

  containerChildren.push(
    {
      type: 14, // Separator
      divider: true,
      spacing: 1,
    },
    {
      type: 1, // ActionRow inside Container
      components: actionButtons,
    },
    {
      type: 10, // Subtle Components V2 footer
      content:
        "-# ANGELOFBKM STUDIO • DREAM • CREATE • GROW • Đồng bộ tự động Website ↔ Discord",
    }
  );

  const v2MessagePayload = {
    flags: 32768, // MessageFlags.IsComponentsV2 (1 << 15)
    components: [
      {
        type: 10, // Top announcement bar above the dark card
        content: hasDirectFreeLink
          ? "🎁 **TÀI NGUYÊN MIỄN PHÍ MỚI TẠI ANGELOFBKM STUDIO** — Bấm nút tải xuống trực tiếp qua Website bên dưới!"
          : "✨ **SẢN PHẨM MỚI TẠI ANGELOFBKM STUDIO** — Đã mở bán đồng thời trên Website & Discord!",
      },
      {
        type: 17, // Container
        accent_color: 0xe11d48,
        components: containerChildren,
      },
    ],
  };

  try {
    // 1. Inspect channel type (15 = Guild Forum, 0 = Guild Text)
    const chRes = await fetch(
      `https://discord.com/api/v10/channels/${encodeURIComponent(room.channelId)}`,
      { headers, signal: AbortSignal.timeout(5000) }
    );
    if (!chRes.ok) {
      const txt = await chRes.text();
      return {
        ok: false,
        roomKey: room.key,
        roomName: room.labelVi,
        error: `Không đọc được phòng Discord (${chRes.status}): ${txt.slice(0, 120)}`,
      };
    }
    const chData = (await chRes.json()) as { id: string; type: number; name?: string };

    if (chData.type === 15) {
      // Forum Channel -> Create a new Forum Thread Post using Components V2
      const threadTitle = `${params.name} — ${shortPriceTag}`.slice(0, 98);
      const threadRes = await fetch(
        `https://discord.com/api/v10/channels/${encodeURIComponent(room.channelId)}/threads`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            name: threadTitle,
            auto_archive_duration: 10080,
            message: v2MessagePayload,
          }),
          signal: AbortSignal.timeout(7000),
        }
      );

      if (!threadRes.ok) {
        const txt = await threadRes.text();
        return {
          ok: false,
          roomKey: room.key,
          roomName: chData.name || room.labelVi,
          channelType: chData.type,
          error: `Không thể tạo bài Forum Discord (${threadRes.status}): ${txt.slice(0, 140)}`,
        };
      }

      const created = (await threadRes.json()) as { id: string };
      return {
        ok: true,
        roomKey: room.key,
        roomName: chData.name || room.labelVi,
        channelType: chData.type,
        postUrl: `https://discord.com/channels/${guildId}/${created.id}`,
      };
    } else {
      // Text / Announcement Channel -> Send Components V2 message directly
      const msgRes = await fetch(
        `https://discord.com/api/v10/channels/${encodeURIComponent(room.channelId)}/messages`,
        {
          method: "POST",
          headers,
          body: JSON.stringify(v2MessagePayload),
          signal: AbortSignal.timeout(7000),
        }
      );

      if (!msgRes.ok) {
        const txt = await msgRes.text();
        return {
          ok: false,
          roomKey: room.key,
          roomName: chData.name || room.labelVi,
          channelType: chData.type,
          error: `Không thể gửi bài lên kênh Discord (${msgRes.status}): ${txt.slice(0, 140)}`,
        };
      }

      const created = (await msgRes.json()) as { id: string };
      return {
        ok: true,
        roomKey: room.key,
        roomName: chData.name || room.labelVi,
        channelType: chData.type,
        postUrl: `https://discord.com/channels/${guildId}/${room.channelId}/${created.id}`,
      };
    }
  } catch (err) {
    return {
      ok: false,
      roomKey: room.key,
      roomName: room.labelVi,
      error: err instanceof Error ? err.message : "Discord API timeout",
    };
  }
}

/**
 * Fetches live Admin & Staff members directly from the Discord Server using Discord Role IDs.
 * Returns real Discord Username, Display Name, Avatar (including animated GIFs), and Role Badge color.
 */
export async function getDiscordTeamMembers(): Promise<DiscordTeamMember[]> {
  const headers = getBotHeaders();
  const guildId = getGuildId();
  if (!headers || !guildId) return [];

  const adminRoleIds = new Set(
    (process.env.DISCORD_ADMIN_ROLE_IDS || "1584906430740303969,1584906432011305146")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );
  const staffRoleIds = new Set(
    (process.env.DISCORD_STAFF_ROLE_IDS || "1584906430740303968")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );
  const targetRoleIds = new Set([...adminRoleIds, ...staffRoleIds]);

  try {
    const [rolesRes, membersRes] = await Promise.all([
      fetch(`https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/roles`, {
        headers,
        next: { revalidate: 180 },
        signal: AbortSignal.timeout(4500),
      }),
      fetch(
        `https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/members?limit=1000`,
        {
          headers,
          next: { revalidate: 180 },
          signal: AbortSignal.timeout(4500),
        }
      ),
    ]);

    if (!rolesRes.ok || !membersRes.ok) return [];

    const roles = (await rolesRes.json()) as Array<{
      id: string;
      name: string;
      color: number;
      position: number;
    }>;
    const members = (await membersRes.json()) as Array<{
      nick?: string | null;
      avatar?: string | null;
      roles: string[];
      user: {
        id: string;
        username: string;
        global_name?: string | null;
        avatar?: string | null;
        discriminator?: string;
        bot?: boolean;
      };
    }>;

    const roleMap = new Map(roles.map((r) => [r.id, r]));

    const team: DiscordTeamMember[] = [];
    for (const m of members) {
      if (m.user.bot) continue;
      const matchedRoles = m.roles
        .filter((rid) => targetRoleIds.has(rid))
        .map((rid) => roleMap.get(rid))
        .filter((r): r is NonNullable<typeof r> => Boolean(r))
        .sort((a, b) => b.position - a.position);

      if (matchedRoles.length === 0) continue;

      const isAdmin = m.roles.some((rid) => adminRoleIds.has(rid));
      const isStaff = m.roles.some((rid) => staffRoleIds.has(rid));

      // Prefer guild-specific avatar, fallback to global user avatar, then default Discord avatar
      let avatarUrl: string;
      let isAnimatedAvatar = false;
      if (m.avatar) {
        isAnimatedAvatar = m.avatar.startsWith("a_");
        const ext = isAnimatedAvatar ? "gif" : "png";
        avatarUrl = `https://cdn.discordapp.com/guilds/${guildId}/users/${m.user.id}/avatars/${m.avatar}.${ext}?size=256`;
      } else if (m.user.avatar) {
        isAnimatedAvatar = m.user.avatar.startsWith("a_");
        const ext = isAnimatedAvatar ? "gif" : "png";
        avatarUrl = `https://cdn.discordapp.com/avatars/${m.user.id}/${m.user.avatar}.${ext}?size=256`;
      } else {
        const idx = Number(BigInt(m.user.id) >> BigInt(22)) % 6;
        avatarUrl = `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
      }

      // Highlight Admin badge first when member has both Admin & Staff
      const primaryRole =
        matchedRoles.find((r) => adminRoleIds.has(r.id)) || matchedRoles[0];
      const primaryColor =
        primaryRole.color > 0
          ? `#${primaryRole.color.toString(16).padStart(6, "0")}`
          : isAdmin
            ? "#FF5255"
            : "#FFEEA8";

      team.push({
        id: m.user.id,
        username: m.user.username,
        displayName: m.nick || m.user.global_name || m.user.username,
        avatarUrl,
        isAnimatedAvatar,
        isAdmin,
        isStaff,
        highestRoleName: primaryRole.name,
        highestRoleColor: primaryColor,
        highestPosition: primaryRole.position,
        roles: matchedRoles.map((r) => ({
          id: r.id,
          name: r.name,
          colorHex:
            r.color > 0
              ? `#${r.color.toString(16).padStart(6, "0")}`
              : "#FDA4AF",
        })),
      });
    }

    // Sort: Admins first, then highest Discord role position, then alphabetical
    team.sort((a, b) => {
      if (a.isAdmin !== b.isAdmin) return a.isAdmin ? -1 : 1;
      if (b.highestPosition !== a.highestPosition) {
        return b.highestPosition - a.highestPosition;
      }
      return a.displayName.localeCompare(b.displayName);
    });

    return team;
  } catch (err) {
    console.warn("[Discord Team] Failed to fetch Discord staff/admin list:", err);
    return [];
  }
}

/**
 * Fetches live Discord server member & online counts for the Tworst-style Studio header stats.
 */
export async function getDiscordGuildStats(): Promise<DiscordGuildStats> {
  const headers = getBotHeaders();
  const guildId = getGuildId();
  if (!headers || !guildId) {
    return {
      guildName: "ANGELOFBKM STUDIO",
      memberCount: 0,
      onlineCount: 0,
      connected: false,
    };
  }

  try {
    const res = await fetch(
      `https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}?with_counts=true`,
      {
        headers,
        next: { revalidate: 180 },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!res.ok) {
      return {
        guildName: "ANGELOFBKM STUDIO",
        memberCount: 0,
        onlineCount: 0,
        connected: false,
      };
    }
    const g = (await res.json()) as {
      name?: string;
      approximate_member_count?: number;
      approximate_presence_count?: number;
    };
    return {
      guildName: g.name || "ANGELOFBKM STUDIO",
      memberCount: g.approximate_member_count ?? 0,
      onlineCount: g.approximate_presence_count ?? 0,
      connected: true,
    };
  } catch {
    return {
      guildName: "ANGELOFBKM STUDIO",
      memberCount: 0,
      onlineCount: 0,
      connected: false,
    };
  }
}

function parsePriceCentsFromText(text: string): { priceCents: number; isFree: boolean } {
  const lower = text.toLowerCase();
  if (lower.includes("liên hệ") || lower.includes("lien he") || lower.includes("contact")) {
    return { priceCents: 0, isFree: true };
  }
  const usdMatch = text.match(/\$\s*(\d+(?:\.\d{1,2})?)/);
  if (usdMatch) {
    const cents = Math.round(Number(usdMatch[1]) * 100);
    return { priceCents: cents, isFree: cents <= 0 };
  }
  const kMatch = text.match(/(\d+(?:[.,]\d+)?)\s*k(?=$|[\s.,!?)])/i);
  if (kMatch) {
    const vnd = Math.round(Number(kMatch[1].replace(",", ".")) * 1000);
    const cents = Math.round((vnd / 25000) * 100);
    return { priceCents: cents, isFree: cents <= 0 };
  }
  const vndMatch = text.match(/(\d{1,3}(?:[.,]\d{3})+)\s*(?:đ|d|vnd|vnđ)?/i);
  if (vndMatch) {
    const vnd = Number(vndMatch[1].replace(/[.,]/g, ""));
    if (vnd >= 1000) {
      const cents = Math.round((vnd / 25000) * 100);
      return { priceCents: cents, isFree: cents <= 0 };
    }
  }
  return { priceCents: 0, isFree: true };
}

function extractV2FromComponents(components?: unknown[]): {
  texts: string[];
  images: string[];
} {
  const texts: string[] = [];
  const images: string[] = [];
  if (!Array.isArray(components)) return { texts, images };

  const walk = (nodes: unknown[]) => {
    for (const node of nodes) {
      if (!node || typeof node !== "object") continue;
      const obj = node as {
        type?: number;
        content?: string;
        items?: Array<{ media?: { url?: string } }>;
        components?: unknown[];
        accessory?: unknown;
      };
      if (obj.type === 10 && typeof obj.content === "string" && obj.content.trim()) {
        texts.push(obj.content.trim());
      }
      if (obj.type === 12 && Array.isArray(obj.items)) {
        for (const it of obj.items) {
          if (it?.media?.url) images.push(it.media.url);
        }
      }
      if (Array.isArray(obj.components)) walk(obj.components);
      if (obj.accessory && typeof obj.accessory === "object") walk([obj.accessory]);
    }
  };
  walk(components);
  return { texts, images };
}

/**
 * Reads existing posts from all 7 Discord Gian Hàng rooms (Forum threads + Text messages)
 * so Admin can 1-click import Discord storefront posts straight into the Website catalog.
 */
export async function fetchDiscordStorefrontPosts(): Promise<DiscordParsedPost[]> {
  const headers = getBotHeaders();
  const guildId = getGuildId();
  if (!headers || !guildId) return [];

  const roomByChannelId = new Map(
    DISCORD_STOREFRONT_ROOMS.map((r) => [r.channelId, r])
  );
  const results: DiscordParsedPost[] = [];

  try {
    // 1. Active Forum Threads across guild
    const activeRes = await fetch(
      `https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/threads/active`,
      { headers, signal: AbortSignal.timeout(5000) }
    );
    const activeThreads = activeRes.ok
      ? (((await activeRes.json()) as { threads?: Array<{ id: string; parent_id: string; name: string; thread_metadata?: { create_timestamp?: string } }> }).threads || [])
      : [];

    const threadsToInspect: Array<{
      id: string;
      parent_id: string;
      name: string;
      createdAt?: string;
    }> = [];
    const seenThreadIds = new Set<string>();

    for (const th of activeThreads) {
      if (roomByChannelId.has(th.parent_id) && !seenThreadIds.has(th.id)) {
        seenThreadIds.add(th.id);
        threadsToInspect.push({
          id: th.id,
          parent_id: th.parent_id,
          name: th.name,
          createdAt: th.thread_metadata?.create_timestamp,
        });
      }
    }

    // 2. Also fetch recent public archived threads + text messages from Text channels (like LAUNCHER)
    for (const room of DISCORD_STOREFRONT_ROOMS) {
      if (room.key === "launcher") {
        const msgRes = await fetch(
          `https://discord.com/api/v10/channels/${encodeURIComponent(room.channelId)}/messages?limit=25`,
          { headers, signal: AbortSignal.timeout(4500) }
        );
        if (!msgRes.ok) continue;
        const msgs = (await msgRes.json()) as Array<{
          id: string;
          content: string;
          timestamp: string;
          attachments?: Array<{ url: string; content_type?: string }>;
          components?: unknown[];
          embeds?: Array<{
            title?: string;
            description?: string;
            image?: { url?: string };
            fields?: Array<{ name: string; value: string }>;
          }>;
        }>;
        for (const msg of msgs) {
          const embed = msg.embeds?.[0];
          const v2 = extractV2FromComponents(msg.components);
          const v2Heading = v2.texts
            .flatMap((t) => t.split(/\r?\n/))
            .find((l) => l.startsWith("## "))
            ?.replace(/^#+\s*/, "");
          const rawTitle = (
            embed?.title ||
            v2Heading ||
            msg.content.split(/\r?\n/).find((l) => l.trim().length > 2) ||
            ""
          )
            .replace(/^[^\p{L}\p{N}]+/u, "")
            .trim();
          if (!rawTitle || rawTitle.length < 3) continue;

          const combinedText = [
            rawTitle,
            embed?.description || "",
            ...(embed?.fields || []).map((f) => `${f.name}: ${f.value}`),
            ...v2.texts,
            msg.content,
          ].join("\n");

          const { priceCents, isFree } = parsePriceCentsFromText(combinedText);
          const imgs = [
            ...(msg.attachments || [])
              .filter((a) => !a.content_type || a.content_type.startsWith("image/"))
              .map((a) => a.url),
            ...v2.images,
            ...(embed?.image?.url ? [embed.image.url] : []),
          ];
          const ytMatch = combinedText.match(
            /https?:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)[a-zA-Z0-9_-]{11}/i
          );
          const gallery = Array.from(
            new Set([...(ytMatch ? [ytMatch[0]] : []), ...imgs])
          );
          const thumb = imgs[0] || "/images/prod-fivem-launcher.jpg";

          const cleanV2Body = v2.texts
            .filter(
              (t) =>
                !t.startsWith("-# ") &&
                !t.startsWith("✨ **SẢN PHẨM MỚI") &&
                !t.startsWith("## ")
            )
            .join("\n\n");

          results.push({
            externalId: msg.id,
            roomKey: room.key,
            marketplace: room.marketplace,
            name: rawTitle.slice(0, 120),
            description: (
              embed?.description ||
              cleanV2Body ||
              msg.content ||
              rawTitle
            )
              .trim()
              .slice(0, 2000),
            priceCents,
            isFree,
            thumbnailUrl: thumb,
            galleryUrls: gallery.length ? gallery : [thumb],
            discordPostUrl: `https://discord.com/channels/${guildId}/${room.channelId}/${msg.id}`,
            createdAt: msg.timestamp,
          });
        }
      } else {
        const archRes = await fetch(
          `https://discord.com/api/v10/channels/${encodeURIComponent(room.channelId)}/threads/archived/public?limit=20`,
          { headers, signal: AbortSignal.timeout(4500) }
        );
        if (archRes.ok) {
          const data = (await archRes.json()) as {
            threads?: Array<{
              id: string;
              parent_id: string;
              name: string;
              thread_metadata?: { create_timestamp?: string };
            }>;
          };
          for (const th of data.threads || []) {
            if (!seenThreadIds.has(th.id)) {
              seenThreadIds.add(th.id);
              threadsToInspect.push({
                id: th.id,
                parent_id: th.parent_id,
                name: th.name,
                createdAt: th.thread_metadata?.create_timestamp,
              });
            }
          }
        }
      }
    }

    // 3. Hydrate starter message for each Forum Thread
    for (const th of threadsToInspect.slice(0, 30)) {
      const room = roomByChannelId.get(th.parent_id);
      if (!room) continue;
      const msgRes = await fetch(
        `https://discord.com/api/v10/channels/${encodeURIComponent(th.id)}/messages?limit=1`,
        { headers, signal: AbortSignal.timeout(4000) }
      );
      const msgs = msgRes.ok
        ? ((await msgRes.json()) as Array<{
            id: string;
            content: string;
            timestamp: string;
            attachments?: Array<{ url: string; content_type?: string }>;
            components?: unknown[];
            embeds?: Array<{
              title?: string;
              description?: string;
              image?: { url?: string };
              fields?: Array<{ name: string; value: string }>;
            }>;
          }>)
        : [];
      const first = msgs[0];
      const embed = first?.embeds?.[0];
      const v2 = extractV2FromComponents(first?.components);
      const cleanName = th.name
        .replace(/\s*[—–-]\s*(?:\d[\d.,]*\s*(?:k|đ|vnđ|vnd)|liên hệ.*|\$\d+.*)$/i, "")
        .trim();
      const combinedText = [
        th.name,
        embed?.description || "",
        ...(embed?.fields || []).map((f) => `${f.name}: ${f.value}`),
        ...v2.texts,
        first?.content || "",
      ].join("\n");

      const { priceCents, isFree } = parsePriceCentsFromText(combinedText);
      const imgs = [
        ...(first?.attachments || [])
          .filter((a) => !a.content_type || a.content_type.startsWith("image/"))
          .map((a) => a.url),
        ...v2.images,
        ...(embed?.image?.url ? [embed.image.url] : []),
      ];
      const ytMatch = combinedText.match(
        /https?:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)[a-zA-Z0-9_-]{11}/i
      );
      const gallery = Array.from(
        new Set([...(ytMatch ? [ytMatch[0]] : []), ...imgs])
      );
      const thumb = imgs[0] || "/branding/hero-banner.webp";
      const cleanV2Body = v2.texts
        .filter(
          (t) =>
            !t.startsWith("-# ") &&
            !t.startsWith("✨ **SẢN PHẨM MỚI") &&
            !t.startsWith("## ")
        )
        .join("\n\n");

      results.push({
        externalId: th.id,
        roomKey: room.key,
        marketplace: room.marketplace,
        name: (cleanName || th.name).slice(0, 120),
        description: (
          embed?.description ||
          cleanV2Body ||
          first?.content ||
          `Sản phẩm chính thức trong phòng ${room.labelVi} tại ANGELOFBKM STUDIO.`
        )
          .trim()
          .slice(0, 2000),
        priceCents,
        isFree,
        thumbnailUrl: thumb,
        galleryUrls: gallery.length ? gallery : [thumb],
        discordPostUrl: `https://discord.com/channels/${guildId}/${th.id}`,
        createdAt: first?.timestamp || th.createdAt || new Date().toISOString(),
      });
    }
  } catch (err) {
    console.warn("[Discord Sync] Error reading storefront rooms:", err);
  }

  return results;
}
