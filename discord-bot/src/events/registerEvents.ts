import { ActivityType, Client, Events } from 'discord.js';
import { BotContext } from '../types/discord';
import { env } from '../config/env';
import { buildSlashCommandCollection } from '../commands/slash';
import { createDatabaseBackup } from '../database/backup';
import { ensureGuildDefaults, getOrCreateSettings } from '../services/settingsService';
import { restorePersistentPanels } from '../services/panelService';
import { registerTicketPanel } from '../modules/ticket/ticketService';
import { registerFeedbackPanel } from '../modules/feedback/feedbackService';
import { registerRecruitmentPanel } from '../modules/recruitment/recruitmentService';
import { registerRolePanel } from '../modules/autorole/autoRoleService';
import { registerFiveMPanel } from '../modules/fivem/fivemService';
import { saveMonthlySnapshot } from '../modules/leaderboard/leaderboardService';
import { invalidateStorefrontRoomCache } from '../modules/products/storefrontService';
import { getCurrentYearMonthVN } from '../utils/time';
import { globalRateLimiter } from '../utils/rateLimit';
import { logger } from '../utils/logger';
import { handleInteractionCreate } from './interactionCreate';
import { handleMessageCreate, handleMessageDelete, handleMessageUpdate } from './messageEvents';
import {
  handleChannelEvent,
  handleGuildBanEvent,
  handleGuildMemberAdd,
  handleGuildMemberRemove,
  handleGuildMemberUpdate,
  handleReactionAdd,
  handleReactionRemove,
  handleRoleEvent,
} from './guildEvents';

export interface RegisteredRuntime {
  timers: NodeJS.Timeout[];
}

export function registerAllPanelBuilders(): void {
  registerTicketPanel();
  registerFeedbackPanel();
  registerRecruitmentPanel();
  registerRolePanel();
  registerFiveMPanel();
}

export function resolveActivityType(type: string): ActivityType {
  switch (type.toUpperCase()) {
    case 'WATCHING':
      return ActivityType.Watching;
    case 'LISTENING':
      return ActivityType.Listening;
    case 'COMPETING':
      return ActivityType.Competing;
    case 'CUSTOM':
      return ActivityType.Custom;
    case 'PLAYING':
    default:
      return ActivityType.Playing;
  }
}

export function registerBotEvents(client: Client, ctx: BotContext): RegisteredRuntime {
  registerAllPanelBuilders();
  const slashCommands = buildSlashCommandCollection();
  const timers: NodeJS.Timeout[] = [];

  client.once(Events.ClientReady, async (readyClient) => {
    logger.info(`AngelOfBKM Bot logged in as ${readyClient.user.tag} (${readyClient.user.id})`, {
      guilds: readyClient.guilds.cache.size,
      slashCommands: slashCommands.size,
    });

    readyClient.user.setPresence({
      status: env.BOT_STATUS,
      activities: [{ name: env.BOT_ACTIVITY_NAME, type: resolveActivityType(env.BOT_ACTIVITY_TYPE) }],
    });

    // Ensure defaults & recover persistent panels across all connected guilds
    for (const guild of readyClient.guilds.cache.values()) {
      await getOrCreateSettings(ctx.prisma, guild.id).catch((err) =>
        logger.warn('Failed to init guild settings', { guildId: guild.id, error: String(err) }),
      );
      await ensureGuildDefaults(ctx.prisma, guild.id).catch(() => null);
    }

    const restored = await restorePersistentPanels(ctx.prisma, readyClient);
    if (restored > 0) {
      logger.info(`Recovered ${restored} missing persistent panel(s) after startup.`);
    }

    // Periodic maintenance: rate-limiter cleanup (every 5 minutes)
    timers.push(
      setInterval(() => {
        globalRateLimiter.cleanup();
      }, 5 * 60_000),
    );

    // Periodic monthly leaderboard snapshot sync (every 6 hours)
    timers.push(
      setInterval(async () => {
        const { year, month } = getCurrentYearMonthVN();
        for (const guild of readyClient.guilds.cache.values()) {
          await saveMonthlySnapshot(ctx.prisma, guild.id, year, month).catch(() => null);
        }
      }, 6 * 3_600_000),
    );

    // Periodic automatic database backups
    if (env.BACKUP_ENABLED) {
      timers.push(
        setInterval(async () => {
          await createDatabaseBackup(ctx.prisma);
        }, env.BACKUP_INTERVAL_HOURS * 3_600_000),
      );
    }
  });

  client.on(Events.GuildCreate, async (guild) => {
    logger.info(`Joined new guild: ${guild.name} (${guild.id})`);
    await getOrCreateSettings(ctx.prisma, guild.id).catch(() => null);
    await ensureGuildDefaults(ctx.prisma, guild.id).catch(() => null);
  });

  client.on(Events.InteractionCreate, (interaction) => {
    void handleInteractionCreate(interaction, slashCommands, ctx);
  });

  client.on(Events.MessageCreate, (message) => {
    invalidateStorefrontRoomCache(message.channelId);
    void handleMessageCreate(message, ctx);
  });

  client.on(Events.ThreadCreate, (thread) => {
    invalidateStorefrontRoomCache(thread.parentId);
  });

  client.on(Events.ThreadDelete, (thread) => {
    invalidateStorefrontRoomCache(thread.parentId);
  });

  client.on(Events.MessageUpdate, (oldMsg, newMsg) => {
    void handleMessageUpdate(oldMsg, newMsg, ctx);
  });

  client.on(Events.MessageDelete, (msg) => {
    void handleMessageDelete(msg, ctx);
  });

  client.on(Events.GuildMemberAdd, (member) => {
    void handleGuildMemberAdd(member, ctx);
  });

  client.on(Events.GuildMemberRemove, (member) => {
    void handleGuildMemberRemove(member, ctx);
  });

  client.on(Events.GuildMemberUpdate, (oldMember, newMember) => {
    void handleGuildMemberUpdate(oldMember, newMember, ctx);
  });

  client.on(Events.GuildRoleCreate, (role) => {
    void handleRoleEvent('ROLE_CREATED', role, ctx);
  });

  client.on(Events.GuildRoleUpdate, (_oldRole, newRole) => {
    void handleRoleEvent('ROLE_UPDATED', newRole, ctx);
  });

  client.on(Events.GuildRoleDelete, (role) => {
    void handleRoleEvent('ROLE_DELETED', role, ctx);
  });

  client.on(Events.ChannelCreate, (channel) => {
    void handleChannelEvent('CHANNEL_CREATED', channel, ctx);
  });

  client.on(Events.ChannelUpdate, (_oldCh, newCh) => {
    void handleChannelEvent('CHANNEL_UPDATED', newCh, ctx);
  });

  client.on(Events.ChannelDelete, (channel) => {
    void handleChannelEvent('CHANNEL_DELETED', channel, ctx);
  });

  client.on(Events.GuildBanAdd, (ban) => {
    void handleGuildBanEvent('MEMBER_BANNED', ban, ctx);
  });

  client.on(Events.GuildBanRemove, (ban) => {
    void handleGuildBanEvent('MEMBER_UNBANNED', ban, ctx);
  });

  client.on(Events.MessageReactionAdd, (reaction, user) => {
    void handleReactionAdd(reaction, user, ctx);
  });

  client.on(Events.MessageReactionRemove, (reaction, user) => {
    void handleReactionRemove(reaction, user, ctx);
  });

  client.on(Events.Error, (err) => {
    logger.error('Discord client error', err);
  });

  client.on(Events.Warn, (msg) => {
    logger.warn('Discord client warning', { message: msg });
  });

  return { timers };
}
