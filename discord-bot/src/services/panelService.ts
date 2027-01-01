import { Client, MessageCreateOptions, TextChannel } from 'discord.js';
import { PersistentPanel, PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';
import { safeJsonParse } from '../utils/format';

export type PanelType = 'TICKET' | 'FEEDBACK' | 'RECRUITMENT' | 'ROLE' | 'FIVEM';

export type PanelPayloadBuilder = (
  prisma: PrismaClient,
  guildId: string,
  config: Record<string, unknown>,
) => Promise<MessageCreateOptions>;

const panelBuilders = new Map<PanelType, PanelPayloadBuilder>();
const recreatingPanelIds = new Set<number>();

export function registerPanelBuilder(type: PanelType, builder: PanelPayloadBuilder): void {
  panelBuilders.set(type, builder);
}

/**
 * Deploys (or replaces existing in same channel & type) a permanent panel without creating duplicates.
 */
export async function deployPersistentPanel(
  prisma: PrismaClient,
  channel: TextChannel,
  panelType: PanelType,
  config: Record<string, unknown> = {},
): Promise<PersistentPanel> {
  const builder = panelBuilders.get(panelType);
  if (!builder) {
    throw new Error(`No panel builder registered for type: ${panelType}`);
  }

  // Remove stale panels of same type in same channel (except ROLE panels with distinct panelIds)
  if (panelType !== 'ROLE') {
    const existingPanels = await prisma.persistentPanel.findMany({
      where: { guildId: channel.guildId, channelId: channel.id, panelType },
    });
    for (const old of existingPanels) {
      const oldMsg = await channel.messages.fetch(old.messageId).catch(() => null);
      if (oldMsg) {
        await oldMsg.delete().catch(() => null);
      }
      await prisma.persistentPanel.delete({ where: { id: old.id } }).catch(() => null);
    }
  }

  const payload = await builder(prisma, channel.guildId, config);
  const sent = await channel.send(payload);

  const saved = await prisma.persistentPanel.create({
    data: {
      guildId: channel.guildId,
      panelType,
      channelId: channel.id,
      messageId: sent.id,
      configJson: JSON.stringify(config),
    },
  });

  logger.info('Deployed persistent panel', {
    panelType,
    guildId: channel.guildId,
    channelId: channel.id,
    messageId: sent.id,
  });

  return saved;
}

/**
 * Verifies all registered panels on startup and recreates any deleted panel cleanly.
 */
export async function restorePersistentPanels(prisma: PrismaClient, client: Client): Promise<number> {
  const panels = await prisma.persistentPanel.findMany();
  let restoredCount = 0;

  for (const panel of panels) {
    const restored = await ensurePanelExists(prisma, client, panel);
    if (restored) restoredCount += 1;
  }

  return restoredCount;
}

/**
 * Called on messageDelete event to immediately recreate a deleted permanent panel without duplicates.
 */
export async function handlePossiblePanelDeletion(
  prisma: PrismaClient,
  client: Client,
  messageId: string,
): Promise<boolean> {
  const panel = await prisma.persistentPanel.findUnique({ where: { messageId } });
  if (!panel) return false;
  return ensurePanelExists(prisma, client, panel, true);
}

async function ensurePanelExists(
  prisma: PrismaClient,
  client: Client,
  panel: PersistentPanel,
  forceRecreate = false,
): Promise<boolean> {
  if (recreatingPanelIds.has(panel.id)) return false;
  const builder = panelBuilders.get(panel.panelType as PanelType);
  if (!builder) return false;

  recreatingPanelIds.add(panel.id);
  try {
    const channel = await client.channels.fetch(panel.channelId).catch(() => null);
    if (!channel || !channel.isTextBased() || !('send' in channel)) {
      return false;
    }
    const textChannel = channel as TextChannel;

    if (!forceRecreate) {
      const existingMsg = await textChannel.messages.fetch(panel.messageId).catch(() => null);
      if (existingMsg) return false;
    }

    // Re-check DB in case another listener already updated it
    const currentRecord = await prisma.persistentPanel.findUnique({ where: { id: panel.id } });
    if (!currentRecord) return false;
    if (forceRecreate && currentRecord.messageId !== panel.messageId) return false;

    const config = safeJsonParse<Record<string, unknown>>(currentRecord.configJson, {});
    const payload = await builder(prisma, currentRecord.guildId, config);
    const sent = await textChannel.send(payload);

    await prisma.persistentPanel.updateMany({
      where: { id: currentRecord.id },
      data: { messageId: sent.id },
    });

    // If role panel, update RoleConfiguration messageId mapping too
    if (currentRecord.panelType === 'ROLE') {
      await prisma.roleConfiguration.updateMany({
        where: { messageId: currentRecord.messageId },
        data: { messageId: sent.id },
      });
    }

    logger.info('Recreated missing persistent panel', {
      panelType: currentRecord.panelType,
      guildId: currentRecord.guildId,
      channelId: currentRecord.channelId,
      oldMessageId: currentRecord.messageId,
      newMessageId: sent.id,
    });
    return true;
  } catch (err) {
    logger.error('Failed to restore persistent panel', { panelId: panel.id, error: String(err) });
    return false;
  } finally {
    recreatingPanelIds.delete(panel.id);
  }
}
