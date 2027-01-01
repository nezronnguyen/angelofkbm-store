import './config/env';
import http from 'http';
import { Client, GatewayIntentBits, Partials } from 'discord.js';
import { env } from './config/env';
import { disconnectPrisma, getPrisma } from './database/prisma';
import { ensureProductCategories } from './services/settingsService';
import { registerBotEvents } from './events/registerEvents';
import { startWebhookServer } from './webhooks/server';
import { deploySlashCommands } from './scripts/deployCommands';
import { BotContext } from './types/discord';
import { logger } from './utils/logger';

export function createDiscordClient(): Client {
  return new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildModeration,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.GuildMessageReactions,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.DirectMessages,
    ],
    partials: [
      Partials.Channel,
      Partials.Message,
      Partials.Reaction,
      Partials.GuildMember,
      Partials.User,
    ],
  });
}

async function bootstrap(): Promise<void> {
  logger.info('Starting AngelOfBKM Management System (Cloud 24/7)...');

  if (!env.DISCORD_TOKEN) {
    logger.error('DISCORD_TOKEN / DISCORD_BOT_TOKEN is not set. Configure environment variables first.');
    process.exit(1);
  }

  const prisma = getPrisma();
  await prisma.$connect();
  await ensureProductCategories(prisma);
  logger.info('PostgreSQL (bot schema) connected and base storefront categories verified.');

  if (env.AUTO_DEPLOY_COMMANDS && env.DISCORD_CLIENT_ID) {
    try {
      await deploySlashCommands({ global: !env.DISCORD_GUILD_ID });
    } catch (err) {
      logger.warn('Auto slash-command sync failed (continuing startup)', { error: String(err) });
    }
  }

  const client = createDiscordClient();
  const ctx: BotContext = {
    client,
    prisma,
    startedAt: new Date(),
    webhookPort: env.WEBHOOK_PORT,
    webhookRunning: false,
  };

  const runtime = registerBotEvents(client, ctx);

  let webhookServer: http.Server | null = null;
  if (env.WEBHOOK_ENABLED) {
    webhookServer = await startWebhookServer(prisma, client, env.WEBHOOK_HOST, env.WEBHOOK_PORT);
    ctx.webhookRunning = true;
  }

  let shuttingDown = false;
  const gracefulShutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`Received ${signal}. Gracefully shutting down AngelOfBKM Bot...`);

    for (const timer of runtime.timers) {
      clearInterval(timer);
    }

    if (webhookServer) {
      await new Promise<void>((resolve) => webhookServer!.close(() => resolve()));
      logger.info('Express webhook server stopped.');
    }

    client.destroy();
    await disconnectPrisma();
    logger.info('Shutdown complete. Goodbye!');
    process.exit(0);
  };

  process.on('SIGINT', () => void gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled Promise Rejection', reason);
  });
  process.on('uncaughtException', (err) => {
    logger.error('Uncaught Exception', err);
  });

  await client.login(env.DISCORD_TOKEN);
}

if (require.main === module) {
  bootstrap().catch(async (err) => {
    logger.error('Fatal startup error', err);
    await disconnectPrisma();
    process.exit(1);
  });
}
