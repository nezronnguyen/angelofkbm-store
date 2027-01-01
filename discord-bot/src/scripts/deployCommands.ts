import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import { env } from '../config/env';
import { getAllSlashCommands } from '../commands/slash';
import { logger } from '../utils/logger';

export async function deploySlashCommands(options: { global?: boolean } = {}): Promise<number> {
  if (!env.DISCORD_TOKEN || !env.DISCORD_CLIENT_ID) {
    throw new Error('Missing DISCORD_TOKEN or DISCORD_CLIENT_ID in environment variables.');
  }

  const commands = getAllSlashCommands();
  const payload = commands.map((c) => c.data.toJSON());
  const rest = new REST({ version: '10' }).setToken(env.DISCORD_TOKEN);

  const isGlobal = options.global || !env.DISCORD_GUILD_ID;

  if (isGlobal) {
    logger.info(`Registering ${payload.length} GLOBAL slash commands...`);
    await rest.put(Routes.applicationCommands(env.DISCORD_CLIENT_ID), { body: payload });
    logger.info(`✅ Successfully registered ${payload.length} global slash commands.`);
  } else {
    logger.info(`Registering ${payload.length} GUILD slash commands to guild ${env.DISCORD_GUILD_ID}...`);
    await rest.put(Routes.applicationGuildCommands(env.DISCORD_CLIENT_ID, env.DISCORD_GUILD_ID), { body: payload });
    logger.info(`✅ Successfully registered ${payload.length} guild slash commands.`);
  }

  return payload.length;
}

if (require.main === module) {
  const isGlobal = process.argv.includes('--global');
  deploySlashCommands({ global: isGlobal }).catch((err) => {
    logger.error('Failed to deploy slash commands', err);
    process.exitCode = 1;
  });
}
