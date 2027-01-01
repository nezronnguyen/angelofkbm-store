import './config/env';
import http from 'http';
import { Client, GatewayIntentBits, Partials } from 'discord.js';
import { env } from './config/env';
import { disconnectPrisma, getPrisma } from './database/prisma';
import { ensureProductCategories } from './services/settingsService';
import { registerBotEvents } from './events/registerEvents';
import { startWebhookServer, updateDiscordDiagnostics } from './webhooks/server';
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

  const client = createDiscordClient();
  const ctx: BotContext = {
    client,
    prisma,
    startedAt: new Date(),
    webhookPort: env.WEBHOOK_PORT,
    webhookRunning: false,
  };

  const runtime = registerBotEvents(client, ctx);

  client.on('clientReady', () => {
    updateDiscordDiagnostics({ state: 'online', lastError: null, rateLimited: false });
  });
  client.on('shardError', (err) => {
    logger.error('Discord shard error', err);
    updateDiscordDiagnostics({ state: 'shard_error', lastError: err.message });
  });
  client.rest.on('rateLimited', (info) => {
    const retrySec = Math.ceil((info.timeToReset || 0) / 1000);
    logger.warn('Discord REST rate limited', {
      route: info.route,
      global: info.global,
      retryAfterSec: retrySec,
    });
    updateDiscordDiagnostics({
      state: 'rate_limited',
      rateLimited: true,
      retryAfterSec: retrySec,
      lastError: `REST rate limited on ${info.route} (retry in ${retrySec}s)`,
    });
  });

  let webhookServer: http.Server | null = null;
  if (env.WEBHOOK_ENABLED) {
    webhookServer = await startWebhookServer(prisma, client, env.WEBHOOK_HOST, env.WEBHOOK_PORT);
    ctx.webhookRunning = true;
  }

  // Probe Discord Gateway HTTP endpoint before login so rate-limit (429) or auth (401) is visible immediately
  try {
    updateDiscordDiagnostics({ state: 'probing_gateway' });
    const probeRes = await fetch('https://discord.com/api/v10/gateway/bot', {
      headers: { Authorization: `Bot ${env.DISCORD_TOKEN}` },
      signal: AbortSignal.timeout(10_000),
    });
    const retryHeader = probeRes.headers.get('retry-after');
    const retryAfterSec = retryHeader ? Math.ceil(Number(retryHeader)) : null;
    updateDiscordDiagnostics({
      gatewayHttpStatus: probeRes.status,
      retryAfterSec,
      rateLimited: probeRes.status === 429,
      state: probeRes.ok ? 'connecting_gateway' : `gateway_http_${probeRes.status}`,
      lastError: probeRes.ok ? null : `Discord /gateway/bot returned HTTP ${probeRes.status}${retryAfterSec ? ` (retry-after ${retryAfterSec}s)` : ''}`,
    });
    logger.info('Discord Gateway pre-login probe result', {
      status: probeRes.status,
      retryAfterSec,
      cfRay: probeRes.headers.get('cf-ray') || null,
    });
  } catch (probeErr) {
    const msg = probeErr instanceof Error ? probeErr.message : String(probeErr);
    logger.warn('Discord Gateway pre-login probe failed', { error: msg });
    updateDiscordDiagnostics({ state: 'probe_failed', lastError: msg });
  }

  if (env.AUTO_DEPLOY_COMMANDS && env.DISCORD_CLIENT_ID) {
    deploySlashCommands({ global: !env.DISCORD_GUILD_ID }).catch((err) => {
      logger.warn('Auto slash-command sync failed (continuing startup)', { error: String(err) });
    });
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

  const loginWithRetry = async (attempt = 1): Promise<void> => {
    try {
      logger.info(`Connecting to Discord Gateway (attempt ${attempt})...`);
      await client.login(env.DISCORD_TOKEN);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      logger.error(`Discord login attempt ${attempt} failed`, { error: msg });
      updateDiscordDiagnostics({ state: 'login_failed', lastError: msg });
      const delayMs = Math.min(120_000, 15_000 * attempt);
      setTimeout(() => {
        if (!shuttingDown) void loginWithRetry(attempt + 1);
      }, delayMs);
    }
  };

  void loginWithRetry(1);
}

if (require.main === module) {
  bootstrap().catch(async (err) => {
    logger.error('Fatal startup error', err);
    await disconnectPrisma();
    process.exit(1);
  });
}
