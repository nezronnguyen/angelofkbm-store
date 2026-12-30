import crypto from "crypto";
import { formatCurrencyExact } from "@/lib/utils";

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
    "https://discord.gg/angelofkbm"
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

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "ANGELOFKBM STORE",
        embeds: [
          {
            ...embed,
            footer: embed.footer ?? { text: "ANGELOFKBM STORE • Automated System" },
            timestamp: embed.timestamp ?? new Date().toISOString(),
          },
        ],
      }),
    });
    return response.ok;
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
    color: 0x8b5cf6,
    fields: [
      { name: "Customer", value: params.customerName, inline: true },
      {
        name: "Discord",
        value: params.discordUsername || "Not linked",
        inline: true,
      },
      {
        name: "Total",
        value: formatCurrencyExact(params.totalCents),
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
        name: "Verified Amount",
        value: formatCurrencyExact(params.totalCents),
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
    color: 0x6366f1,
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
          "X-Audit-Log-Reason": "ANGELOFKBM STORE verified purchase role assignment",
        },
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
