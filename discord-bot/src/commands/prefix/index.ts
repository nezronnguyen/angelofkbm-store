import { Message } from 'discord.js';
import { BotContext, PrefixCommand } from '../../types/discord';
import { qrPrefixCommand } from '../../modules/orders/orderCommands';
import { topPrefixCommand } from '../../modules/leaderboard/leaderboardCommands';
import { donePrefixCommand } from '../../modules/ticket/doneCommand';
import { getOrCreateSettings } from '../../services/settingsService';
import { isAdminMember, isStaffMember } from '../../utils/permissions';
import { globalRateLimiter } from '../../utils/rateLimit';
import { logger } from '../../utils/logger';

export function getAllPrefixCommands(): PrefixCommand[] {
  return [qrPrefixCommand, topPrefixCommand, donePrefixCommand];
}

export async function dispatchPrefixCommand(message: Message, ctx: BotContext): Promise<boolean> {
  if (message.author.bot || !message.guildId) return false;
  const content = message.content.trim();
  if (!content) return false;

  for (const cmd of getAllPrefixCommands()) {
    if (!content.startsWith(cmd.prefix)) continue;

    const withoutPrefix = content.slice(cmd.prefix.length).trim();
    const parts = withoutPrefix.split(/\s+/);
    const invoked = parts.shift()?.toLowerCase();
    if (!invoked) continue;

    const matches = invoked === cmd.name.toLowerCase() || (cmd.aliases || []).includes(invoked);
    if (!matches) continue;

    const settings = await getOrCreateSettings(ctx.prisma, message.guildId);
    const member =
      message.member ||
      (message.guild ? await message.guild.members.fetch(message.author.id).catch(() => null) : null);

    // Admins and Staff bypass prefix rate limits so .qr, !top, and .done ALWAYS respond immediately
    if (!isAdminMember(member, settings) && !isStaffMember(member, settings)) {
      const rate = globalRateLimiter.consume(`prefix:${cmd.name}:${message.author.id}`, 4, 10_000);
      if (!rate.allowed) {
        await message.reply(`⏳ Vui lòng chờ ${Math.ceil(rate.retryAfterMs / 1000)} giây trước khi dùng lại lệnh \`${cmd.prefix}${cmd.name}\`.`).catch(() => null);
        return true;
      }
    }

    try {
      await cmd.execute(message, parts, ctx);
    } catch (err) {
      logger.error(`Prefix command ${cmd.prefix}${cmd.name} error`, err);
      await message.reply('❌ Đã xảy ra lỗi khi xử lý lệnh. Vui lòng thử lại sau.').catch(() => null);
    }
    return true;
  }

  return false;
}
