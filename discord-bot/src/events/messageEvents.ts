import { Message, PartialMessage } from 'discord.js';
import { BotContext } from '../types/discord';
import { dispatchPrefixCommand } from '../commands/prefix';
import { inspectMessageForSpam } from '../modules/antiraid/antiRaidService';
import { dispatchSystemLog } from '../modules/logging/loggingService';
import { handlePossiblePanelDeletion } from '../services/panelService';
import { truncate } from '../utils/format';

export async function handleMessageCreate(message: Message, ctx: BotContext): Promise<void> {
  if (!message.guild || !message.guildId || message.author.bot) return;

  // 1. Run Anti-Spam detection first
  const wasSpam = await inspectMessageForSpam(message, ctx);
  if (wasSpam) return;

  // 2. Dispatch prefix commands (.qr, !top)
  await dispatchPrefixCommand(message, ctx);

  // 3. Optional full message log (only sent to Discord if MESSAGE_LOG category is enabled)
  const logCfg = await ctx.prisma.logConfig.findUnique({
    where: { guildId_category: { guildId: message.guildId, category: 'MESSAGE_LOG' } },
  });
  if (logCfg?.enabled) {
    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: message.guildId,
      category: 'MESSAGE_LOG',
      action: 'MESSAGE_SENT',
      actorId: message.author.id,
      channelId: message.channelId,
      description: truncate(message.content || '[Attachment / Embed]', 1800),
      details: { messageId: message.id, attachments: message.attachments.size },
    });
  }
}

export async function handleMessageUpdate(
  oldMessage: Message | PartialMessage,
  newMessage: Message | PartialMessage,
  ctx: BotContext,
): Promise<void> {
  if (!newMessage.guildId) return;
  if (newMessage.author?.bot) return;
  if (oldMessage.content === newMessage.content) return;

  await dispatchSystemLog(ctx.prisma, ctx.client, {
    guildId: newMessage.guildId,
    category: 'MESSAGE_EDIT',
    action: 'MESSAGE_EDITED',
    actorId: newMessage.author?.id || null,
    channelId: newMessage.channelId,
    description: `Tin nhắn \`${newMessage.id}\` đã được chỉnh sửa tại <#${newMessage.channelId}>.`,
    fields: [
      { name: '📝 Trước khi sửa', value: truncate(oldMessage.content || '*[Không có trong cache]*', 1000), inline: false },
      { name: '✏️ Sau khi sửa', value: truncate(newMessage.content || '*[Trống]*', 1000), inline: false },
    ],
  });
}

export async function handleMessageDelete(message: Message | PartialMessage, ctx: BotContext): Promise<void> {
  if (!message.guildId) return;

  // Automatically recreate permanent panels (Ticket, Feedback, Recruitment, Role, FiveM) if accidentally deleted
  await handlePossiblePanelDeletion(ctx.prisma, ctx.client, message.id);

  if (message.author?.bot) return;

  await dispatchSystemLog(ctx.prisma, ctx.client, {
    guildId: message.guildId,
    category: 'MESSAGE_DELETE',
    action: 'MESSAGE_DELETED',
    actorId: message.author?.id || null,
    channelId: message.channelId,
    description: `Một tin nhắn (\`${message.id}\`) đã bị xóa tại <#${message.channelId}>.`,
    fields: [
      { name: '🗑️ Nội dung tin nhắn', value: truncate(message.content || '*[Không có nội dung hoặc ngoài cache]*', 1000), inline: false },
    ],
  });
}
