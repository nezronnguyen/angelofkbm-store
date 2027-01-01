import { AttachmentBuilder, Client, MessageFlags, TextChannel, WebhookClient } from 'discord.js';
import { PrismaClient } from '@prisma/client';
import { LOG_CATEGORIES, LogCategoryKey } from '../../config/constants';
import { env } from '../../config/env';
import { getOrCreateSettings } from '../../services/settingsService';
import { asMessagePayload, buildStudioCard, StudioCardField } from '../../utils/componentsV2';
import { logger, sanitizeData, sanitizeString } from '../../utils/logger';
import { formatDateTimeVN } from '../../utils/time';
import { truncate } from '../../utils/format';

export interface SystemLogPayload {
  guildId: string;
  category: LogCategoryKey;
  action: string;
  actorId?: string | null;
  targetId?: string | null;
  channelId?: string | null;
  result?: 'SUCCESS' | 'FAILED' | 'BLOCKED' | 'WARNING' | 'INFO';
  title?: string;
  description?: string;
  accentColor?: number;
  fields?: Array<{ name: string; value: string; inline?: boolean }>;
  details?: Record<string, unknown>;
  files?: AttachmentBuilder[];
  fallbackChannelId?: string | null;
}

export async function dispatchSystemLog(
  prisma: PrismaClient,
  client: Client | null,
  payload: SystemLogPayload,
): Promise<void> {
  const safeDetails = sanitizeData(payload.details || {}) as Record<string, unknown>;
  const safeAction = sanitizeString(payload.action);

  try {
    await prisma.serverLog.create({
      data: {
        guildId: payload.guildId,
        category: payload.category,
        actorId: payload.actorId || null,
        targetId: payload.targetId || null,
        channelId: payload.channelId || null,
        action: safeAction,
        result: payload.result || 'SUCCESS',
        detailsJson: JSON.stringify(safeDetails),
      },
    });
  } catch (err) {
    logger.error('Failed to persist ServerLog', { category: payload.category, error: String(err) });
  }

  if (!client) return;

  try {
    const config = await prisma.logConfig.findUnique({
      where: { guildId_category: { guildId: payload.guildId, category: payload.category } },
    });

    const settings = await getOrCreateSettings(prisma, payload.guildId);
    const envPaymentLogChannel = (process.env.PAYMENT_LOG_CHANNEL_ID || env.PAYMENT_LOG_CHANNEL_ID || '').trim() || null;
    const envTicketLogChannel = (process.env.TICKET_LOG_CHANNEL_ID || env.TICKET_LOG_CHANNEL_ID || '').trim() || null;
    const channelId =
      config?.enabled && config.channelId
        ? config.channelId
        : payload.category === 'TICKET_LOG' && settings.ticketLogChannelId && config?.enabled !== false
          ? settings.ticketLogChannelId
          : payload.category === 'TICKET_LOG' && envTicketLogChannel && (!config || config.enabled || !config.channelId)
            ? envTicketLogChannel
            : payload.category === 'PAYMENT_LOG' && envPaymentLogChannel && (!config || config.enabled || !config.channelId)
              ? envPaymentLogChannel
              : payload.fallbackChannelId || null;

    if (!channelId) return;
    if (
      config &&
      !config.enabled &&
      !payload.fallbackChannelId &&
      !(payload.category === 'PAYMENT_LOG' && envPaymentLogChannel && !config.channelId) &&
      !(payload.category === 'TICKET_LOG' && envTicketLogChannel && !config.channelId)
    ) {
      return;
    }

    const isDiscordWebhookUrl = /^https:\/\/([a-z0-9-]+\.)?discord(app)?\.com\/api\/webhooks\//i.test(channelId);
    let targetChannel: TextChannel | null = null;
    if (!isDiscordWebhookUrl) {
      const channel = await client.channels.fetch(channelId).catch(() => null);
      if (!channel || !channel.isTextBased() || !('send' in channel)) return;
      targetChannel = channel as TextChannel;
    }

    const catMeta = LOG_CATEGORIES[payload.category];
    const fields: StudioCardField[] = [];
    if (payload.actorId) {
      fields.push({ label: '👤 **Thực hiện**', value: `<@${payload.actorId}> (\`${payload.actorId}\`)` });
    }
    if (payload.targetId) {
      fields.push({ label: '🎯 **Đối tượng**', value: `<@${payload.targetId}> (\`${payload.targetId}\`)` });
    }
    if (payload.channelId) {
      fields.push({ label: '💬 **Kênh**', value: `<#${payload.channelId}>` });
    }
    if (payload.fields && payload.fields.length > 0) {
      for (const f of payload.fields.slice(0, 15)) {
        fields.push({
          label: `**${truncate(sanitizeString(f.name), 120)}**`,
          value: truncate(sanitizeString(f.value || '—'), 900),
        });
      }
    }
    fields.push({ label: '🕒 **Thời gian**', value: formatDateTimeVN() });

    const resBadge = payload.result || 'SUCCESS';
    const ansiColor =
      resBadge === 'FAILED' || resBadge === 'BLOCKED'
        ? '\u001b[1;31m'
        : resBadge === 'WARNING'
          ? '\u001b[1;33m'
          : '\u001b[1;32m';

    const card = await buildStudioCard({
      settings,
      accentColor: payload.accentColor,
      title: payload.title || `${catMeta.emoji} ${catMeta.label} – ${safeAction}`,
      subtitle: `> ${catMeta.emoji} \`${safeAction}\` • **${catMeta.label}**`,
      description: payload.description ? truncate(sanitizeString(payload.description), 2500) : undefined,
      fields,
      ansiLines: [`\u001b[1;34m[+] RESULT:\u001b[0m ${ansiColor}${resBadge}\u001b[0m`],
      includeLogo:
        payload.category === 'PAYMENT_LOG' ||
        payload.category === 'PURCHASE_LOG' ||
        payload.category === 'TICKET_LOG',
      footer: `${settings.systemName} • ${catMeta.label}`,
      extraFiles: payload.files,
    });

    if (isDiscordWebhookUrl) {
      const wh = new WebhookClient({ url: channelId });
      try {
        await wh.send({
          username: settings.botName || 'AngelOfBKM',
          avatarURL: settings.storeLogoUrl || undefined,
          withComponents: true,
          flags: MessageFlags.IsComponentsV2,
          components: card.components,
          ...(card.files.length > 0 ? { files: card.files } : {}),
        });
      } finally {
        wh.destroy();
      }
      return;
    }

    await targetChannel!.send(asMessagePayload(card));
  } catch (err) {
    logger.warn('Failed to send log message to Discord channel', {
      category: payload.category,
      guildId: payload.guildId,
      error: String(err),
    });
  }
}

export async function setLogCategoryConfig(
  prisma: PrismaClient,
  guildId: string,
  category: LogCategoryKey,
  channelId: string | null,
  enabled: boolean,
) {
  return prisma.logConfig.upsert({
    where: { guildId_category: { guildId, category } },
    update: {
      ...(channelId !== undefined ? { channelId } : {}),
      enabled,
    },
    create: {
      guildId,
      category,
      channelId,
      enabled,
    },
  });
}
