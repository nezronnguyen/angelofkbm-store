import crypto from "crypto";
import { centsToVnd, formatMoney } from "@/lib/i18n";

/**
 * Server-only Discord integration layer.
 * Never imports into client components and never exposes tokens via NEXT_PUBLIC_.
 *
 * Persistent Discord Gateway connections should be deployed separately (see /discord-bot)
 * rather than inside Vercel serverless functions.
 */

interface DiscordEmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

interface DiscordEmbed {
  title: string;
  description?: string;
  color: number;
  fields?: DiscordEmbedField[];
  footer?: { text: string };
  timestamp?: string;
}

export function isDiscordOAuthConfigured(): boolean {
  return Boolean(
    process.env.DISCORD_CLIENT_ID?.trim() &&
      process.env.DISCORD_CLIENT_SECRET?.trim()
  );
}

export function isDiscordWebhookConfigured(): boolean {
  return Boolean(process.env.DISCORD_WEBHOOK_URL?.trim());
}

export function isDiscordBotRestConfigured(): boolean {
  return Boolean(
    process.env.DISCORD_BOT_TOKEN?.trim() &&
      process.env.DISCORD_GUILD_ID?.trim()
  );
}

export function getPublicDiscordInvite(): string {
  return (
    process.env.NEXT_PUBLIC_DISCORD_INVITE?.trim() ||
    "https://discord.gg/angelofbkm"
  );
}

export function getPublicDiscordTicketUrl(): string {
  return (
    process.env.NEXT_PUBLIC_DISCORD_TICKET_URL?.trim() ||
    getPublicDiscordInvite()
  );
}

async function sendDiscordWebhookEmbed(embed: DiscordEmbed): Promise<boolean> {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL?.trim();
  if (!webhookUrl) return false;

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "https://angelofkbm-store.vercel.app")
  ).replace(/\/$/, "");
  const logoUrl = `${siteUrl}/branding/logo-rounded.png`;

  const bodyLines: string[] = [];
  if (embed.description) bodyLines.push(embed.description);
  if (embed.fields && embed.fields.length > 0) {
    bodyLines.push(
      embed.fields.map((f) => `• **${f.name}:** ${f.value}`).join("\n")
    );
  }

  const v2Payload = {
    username: "ANGELOFBKM STUDIO",
    avatar_url: logoUrl,
    flags: 32768,
    components: [
      {
        type: 17,
        accent_color: embed.color,
        components: [
          {
            type: 9,
            components: [
              {
                type: 10,
                content: `## ${embed.title}`,
              },
            ],
            accessory: {
              type: 11,
              media: { url: logoUrl },
              description: "ANGELOFBKM STUDIO",
            },
          },
          ...(bodyLines.length > 0
            ? [
                { type: 14, divider: true, spacing: 1 },
                { type: 10, content: bodyLines.join("\n\n").slice(0, 3800) },
              ]
            : []),
          {
            type: 10,
            content: `-# ${embed.footer?.text || "ANGELOFBKM STUDIO • Hệ thống tự động"}`,
          },
        ],
      },
    ],
  };

  try {
    const v2Url = webhookUrl.includes("?")
      ? `${webhookUrl}&with_components=true`
      : `${webhookUrl}?with_components=true`;
    const response = await fetch(v2Url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(v2Payload),
      signal: AbortSignal.timeout(4000),
    });
    if (response.ok) return true;

    // Fallback to classic embed if webhook URL does not support with_components
    const fallbackRes = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "ANGELOFBKM STUDIO",
        avatar_url: logoUrl,
        embeds: [
          {
            ...embed,
            footer: embed.footer ?? {
              text: "ANGELOFBKM STUDIO • Hệ thống tự động",
            },
            timestamp: embed.timestamp ?? new Date().toISOString(),
          },
        ],
      }),
      signal: AbortSignal.timeout(4000),
    });
    return fallbackRes.ok;
  } catch (error) {
    console.error("[Discord Webhook] Failed to deliver notification:", error);
    return false;
  }
}

export async function notifyDiscordNewOrder(params: {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  discordUsername?: string | null;
  totalCents: number;
  paymentMethod: string;
  itemNames: string[];
}): Promise<boolean> {
  return sendDiscordWebhookEmbed({
    title: `New Order Created — ${params.orderNumber}`,
    color: 0xe11d48,
    fields: [
      { name: "Customer", value: params.customerName, inline: true },
      {
        name: "Discord",
        value: params.discordUsername || "Not linked",
        inline: true,
      },
      {
        name: "Tổng thanh toán",
        value: `${formatMoney(params.totalCents, "VND", "vi")} (${formatMoney(params.totalCents, "USD", "en", { exact: true })})`,
        inline: true,
      },
      { name: "Payment Method", value: params.paymentMethod, inline: true },
      {
        name: "Items",
        value: params.itemNames.slice(0, 8).join("\n") || "Digital items",
        inline: false,
      },
    ],
  });
}

export async function notifyDiscordPaymentVerified(params: {
  orderNumber: string;
  customerName: string;
  discordUsername?: string | null;
  totalCents: number;
  provider: string;
}): Promise<boolean> {
  return sendDiscordWebhookEmbed({
    title: `Payment Verified — ${params.orderNumber}`,
    description:
      "Payment confirmation verified on the server. Digital download entitlements have been unlocked.",
    color: 0x22c55e,
    fields: [
      { name: "Customer", value: params.customerName, inline: true },
      {
        name: "Discord",
        value: params.discordUsername || "Not linked",
        inline: true,
      },
      {
        name: "Số tiền xác nhận",
        value: `${formatMoney(params.totalCents, "VND", "vi")} (${formatMoney(params.totalCents, "USD", "en", { exact: true })})`,
        inline: true,
      },
      { name: "Provider", value: params.provider, inline: true },
    ],
  });
}

export async function notifyDiscordDelivery(params: {
  orderNumber: string;
  customerName: string;
  discordUsername?: string | null;
  deliveryNotes?: string | null;
}): Promise<boolean> {
  return sendDiscordWebhookEmbed({
    title: `Order Delivered — ${params.orderNumber}`,
    description: params.deliveryNotes || "Order fulfillment marked as delivered.",
    color: 0xdc2626,
    fields: [
      { name: "Customer", value: params.customerName, inline: true },
      {
        name: "Discord",
        value: params.discordUsername || "Not linked",
        inline: true,
      },
    ],
  });
}

export async function notifyDiscordSupportTicket(params: {
  ticketNumber: string;
  subject: string;
  category: string;
  priority: string;
  email: string;
  discordUsername?: string | null;
}): Promise<boolean> {
  return sendDiscordWebhookEmbed({
    title: `Support Ticket Opened — ${params.ticketNumber}`,
    description: params.subject,
    color: 0xf59e0b,
    fields: [
      { name: "Category", value: params.category, inline: true },
      { name: "Priority", value: params.priority, inline: true },
      {
        name: "Discord",
        value: params.discordUsername || "Not provided",
        inline: true,
      },
    ],
  });
}

/**
 * Assigns the verified customer role to a Discord user via Discord REST API.
 * Safe to call inside serverless handlers because it uses HTTPS REST, not a Gateway socket.
 */
export async function assignDiscordCustomerRole(
  discordUserId: string
): Promise<{ success: boolean; reason?: string }> {
  const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
  const guildId = process.env.DISCORD_GUILD_ID?.trim();
  const roleId = process.env.DISCORD_CUSTOMER_ROLE_ID?.trim();

  if (!botToken || !guildId || !roleId) {
    return {
      success: false,
      reason: "Discord Bot REST credentials or customer role ID not configured.",
    };
  }

  try {
    const res = await fetch(
      `https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(discordUserId)}/roles/${encodeURIComponent(roleId)}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bot ${botToken}`,
          "X-Audit-Log-Reason": "ANGELOFBKM STUDIO verified purchase role assignment",
        },
        signal: AbortSignal.timeout(4000),
      }
    );

    if (!res.ok) {
      const text = await res.text();
      return { success: false, reason: `Discord API ${res.status}: ${text}` };
    }
    return { success: true };
  } catch (error) {
    return {
      success: false,
      reason: error instanceof Error ? error.message : "Unknown Discord REST error",
    };
  }
}

/**
 * Verifies shared HMAC or bearer secret from an external persistent Discord Bot service.
 */
export function verifyExternalBotRequest(
  providedSecret: string | null
): boolean {
  const expected = process.env.DISCORD_BOT_API_SECRET?.trim();
  if (!expected || !providedSecret) return false;
  const a = Buffer.from(providedSecret);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Optionally publishes newly created Website products directly to the AngelOfBKM Management Discord Bot
 * (`POST /api/products/publish`) so they immediately post into the matching Discord Gian Hàng room
 * (LAUNCHER, SCRIPT-OTHER, MAPS-OTHER, UI-LAUNCHER-OTHER, MINECRAFT-MODPACK, CÀY-THUÊ, DISCORD-BOT)
 * and appear inside Purchase Tickets!
 */
export async function publishProductToDiscordBot(params: {
  name: string;
  slug: string;
  categorySlug: string;
  marketplace: string;
  description: string;
  priceCents: number;
  isFree: boolean;
  thumbnailUrl?: string | null;
}): Promise<boolean> {
  const botApiBase = process.env.DISCORD_BOT_API_URL?.trim().replace(/\/$/, "");
  const botApiSecret = process.env.DISCORD_BOT_API_SECRET?.trim();
  if (!botApiBase || !botApiSecret) return false;

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "https://angelofkbm-store.vercel.app")
  ).replace(/\/$/, "");
  const productUrl = `${siteUrl}/product/${params.slug}`;
  const imageUrl =
    params.thumbnailUrl && /^https?:\/\//i.test(params.thumbnailUrl)
      ? params.thumbnailUrl
      : params.thumbnailUrl
        ? `${siteUrl}${params.thumbnailUrl.startsWith("/") ? "" : "/"}${params.thumbnailUrl}`
        : null;

  const hint = `${params.categorySlug} ${params.marketplace} ${params.name}`.toLowerCase();
  const mappedCategory =
    hint.includes("ui") && hint.includes("launcher")
      ? "ui-launcher-other"
      : hint.includes("launcher")
        ? "launcher"
        : hint.includes("map") || hint.includes("mlo")
          ? "maps-other"
          : hint.includes("minecraft") || hint.includes("modpack")
            ? "minecraft-modpack"
            : hint.includes("roblox") || hint.includes("boost") || hint.includes("cay")
              ? "cay-thue"
              : hint.includes("discord") || hint.includes("bot")
                ? "discord-bot"
                : "script-other";

  try {
    const res = await fetch(`${botApiBase}/api/products/publish`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${botApiSecret}`,
      },
      body: JSON.stringify({
        category: mappedCategory,
        name: params.name,
        price:
          params.isFree || params.priceCents <= 0
            ? "Liên hệ Discord"
            : centsToVnd(params.priceCents),
        description: params.description,
        imageUrl,
        url: productUrl,
      }),
      signal: AbortSignal.timeout(6000),
    });
    return res.ok;
  } catch (error) {
    console.warn("[Discord Bot Sync] Failed to push product to Discord Bot:", error);
    return false;
  }
}
