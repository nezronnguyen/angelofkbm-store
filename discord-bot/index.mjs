/**
 * ANGELOFBKM STORE — Standalone Persistent Discord Gateway Bot
 *
 * Deploy this service separately on a persistent Node.js host (Railway, Fly.io, Render, or VPS).
 * Do NOT run persistent Discord Gateway WebSocket connections inside Vercel serverless functions.
 *
 * Required environment variables:
 * - DISCORD_BOT_TOKEN
 * - DISCORD_GUILD_ID
 * - DISCORD_BOT_API_SECRET   (must match the Next.js server DISCORD_BOT_API_SECRET)
 * - STORE_API_BASE_URL       (e.g. https://angelofbkm-store.vercel.app)
 */

import { Client, EmbedBuilder, GatewayIntentBits, REST, Routes, SlashCommandBuilder } from "discord.js";

const token = process.env.DISCORD_BOT_TOKEN;
const guildId = process.env.DISCORD_GUILD_ID;
const apiSecret = process.env.DISCORD_BOT_API_SECRET;
const storeBaseUrl = (process.env.STORE_API_BASE_URL || "https://angelofbkm-store.vercel.app").replace(/\/$/, "");

if (!token || !guildId || !apiSecret) {
  console.error("Missing DISCORD_BOT_TOKEN, DISCORD_GUILD_ID, or DISCORD_BOT_API_SECRET.");
  process.exit(1);
}

const commands = [
  new SlashCommandBuilder()
    .setName("order")
    .setDescription("Look up an ANGELOFBKM STORE order status by Order ID")
    .addStringOption((opt) =>
      opt
        .setName("order_id")
        .setDescription("Order ID (e.g. AOBKM-20261230-XXXXXX)")
        .setRequired(true)
    ),
].map((c) => c.toJSON());

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

client.once("ready", async (readyClient) => {
  console.log(`[ANGELOFBKM Bot] Logged in as ${readyClient.user.tag}`);
  const rest = new REST({ version: "10" }).setToken(token);
  try {
    // Use POST (single-command upsert) instead of PUT so we NEVER wipe existing slash commands
    // if this helper shares the same Discord Application as the main AngelOfBKM Management Bot!
    for (const cmd of commands) {
      await rest.post(Routes.applicationGuildCommands(readyClient.user.id, guildId), {
        body: cmd,
      });
    }
    console.log("[ANGELOFBKM Bot] Guild /order slash command synced safely without overwriting other commands.");
  } catch (err) {
    console.error("[ANGELOFBKM Bot] Command registration error:", err);
  }
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== "order") return;

  const orderId = interaction.options.getString("order_id", true).trim();
  await interaction.deferReply({ ephemeral: true });

  try {
    const res = await fetch(`${storeBaseUrl}/api/discord/bot-webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-aobkm-bot-secret": apiSecret,
      },
      body: JSON.stringify({ action: "lookup_order", orderNumber: orderId }),
    });

    const data = await res.json();
    if (!res.ok || !data.order) {
      await interaction.editReply(data.error || `Order \`${orderId}\` was not found.`);
      return;
    }

    const order = data.order;
    const embed = new EmbedBuilder()
      .setTitle(`Order ${order.orderNumber}`)
      .setColor(order.payment?.status === "PAID" ? 0x22c55e : 0x8b5cf6)
      .addFields(
        { name: "Order Status", value: String(order.status), inline: true },
        { name: "Payment", value: String(order.payment?.status || "PENDING"), inline: true },
        { name: "Delivery", value: String(order.deliveryStatus), inline: true },
        {
          name: "Total",
          value: `$${(order.totalCents / 100).toFixed(2)}`,
          inline: true,
        },
        {
          name: "Items",
          value: order.items.map((i) => `• ${i.productName} ×${i.quantity}`).join("\n") || "N/A",
        }
      )
      .setFooter({ text: "ANGELOFBKM STORE • Verified Lookup" })
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  } catch (err) {
    console.error("[ANGELOFBKM Bot] Lookup error:", err);
    await interaction.editReply("Could not reach the ANGELOFBKM STORE API.");
  }
});

client.login(token);
