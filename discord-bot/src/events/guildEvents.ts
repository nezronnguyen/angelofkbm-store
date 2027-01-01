import {
  AuditLogEvent,
  DMChannel,
  GuildBan,
  GuildChannel,
  GuildMember,
  MessageReaction,
  PartialGuildMember,
  PartialMessageReaction,
  PartialUser,
  Role,
  User,
} from 'discord.js';
import { TICKET_STATUS } from '../config/constants';
import { BotContext } from '../types/discord';
import { ensureUser } from '../database/prisma';
import { assignAutoJoinRole, handleReactionRoleChange } from '../modules/autorole/autoRoleService';
import { inspectMemberJoinForRaid } from '../modules/antiraid/antiRaidService';
import { dispatchSystemLog } from '../modules/logging/loggingService';
import { formatDateTimeVN } from '../utils/time';

export async function handleGuildMemberAdd(member: GuildMember, ctx: BotContext): Promise<void> {
  await ensureUser(ctx.prisma, {
    id: member.id,
    username: member.user.username,
    displayName: member.displayName,
    avatarUrl: member.user.displayAvatarURL(),
  }).catch(() => null);

  await assignAutoJoinRole(ctx.prisma, member);
  await inspectMemberJoinForRaid(member, ctx);

  await dispatchSystemLog(ctx.prisma, ctx.client, {
    guildId: member.guild.id,
    category: 'MEMBER_JOIN',
    action: 'MEMBER_JOINED',
    targetId: member.id,
    description: `<@${member.id}> (**${member.user.tag}**) đã tham gia máy chủ.`,
    fields: [
      { name: '📅 Ngày tạo tài khoản', value: formatDateTimeVN(member.user.createdAt), inline: true },
      { name: '👥 Tổng thành viên', value: `${member.guild.memberCount}`, inline: true },
    ],
  });
}

export async function handleGuildMemberRemove(member: GuildMember | PartialGuildMember, ctx: BotContext): Promise<void> {
  await dispatchSystemLog(ctx.prisma, ctx.client, {
    guildId: member.guild.id,
    category: 'MEMBER_LEAVE',
    action: 'MEMBER_LEFT',
    targetId: member.id,
    description: `**${member.user?.tag || member.id}** (<@${member.id}>) đã rời khỏi máy chủ.`,
    fields: [{ name: '👥 Tổng thành viên còn lại', value: `${member.guild.memberCount}`, inline: true }],
  });
}

export async function handleGuildMemberUpdate(
  oldMember: GuildMember | PartialGuildMember,
  newMember: GuildMember,
  ctx: BotContext,
): Promise<void> {
  const oldRoles = oldMember.roles.cache;
  const newRoles = newMember.roles.cache;
  const added = newRoles.filter((r) => !oldRoles.has(r.id));
  const removed = oldRoles.filter((r) => !newRoles.has(r.id));

  if (added.size === 0 && removed.size === 0) return;

  const fields: Array<{ name: string; value: string; inline?: boolean }> = [];
  if (added.size > 0) fields.push({ name: '➕ Role được thêm', value: added.map((r) => `<@&${r.id}>`).join(', '), inline: false });
  if (removed.size > 0) fields.push({ name: '➖ Role bị gỡ', value: removed.map((r) => `<@&${r.id}>`).join(', '), inline: false });

  await dispatchSystemLog(ctx.prisma, ctx.client, {
    guildId: newMember.guild.id,
    category: 'ROLE_LOG',
    action: 'MEMBER_ROLES_UPDATED',
    targetId: newMember.id,
    description: `Cập nhật role của <@${newMember.id}>.`,
    fields,
  });
}

export async function handleRoleEvent(action: 'ROLE_CREATED' | 'ROLE_UPDATED' | 'ROLE_DELETED', role: Role, ctx: BotContext): Promise<void> {
  await dispatchSystemLog(ctx.prisma, ctx.client, {
    guildId: role.guild.id,
    category: 'ROLE_LOG',
    action,
    description: `Role **${role.name}** (\`${role.id}\`) — Hành động: \`${action}\`.`,
  });
}

export async function handleChannelEvent(
  action: 'CHANNEL_CREATED' | 'CHANNEL_UPDATED' | 'CHANNEL_DELETED',
  channel: GuildChannel | DMChannel,
  ctx: BotContext,
): Promise<void> {
  if (!('guildId' in channel) || !channel.guildId) return;

  // If a Ticket channel was manually deleted directly in Discord (bypassing the Delete Ticket button),
  // automatically mark it DELETED in DB and dispatch a TICKET_DELETED log so no ticket deletion goes unlogged!
  if (action === 'CHANNEL_DELETED') {
    const existingTicket = await ctx.prisma.ticket
      .findUnique({ where: { channelId: channel.id } })
      .catch(() => null);

    if (existingTicket && existingTicket.status !== TICKET_STATUS.DELETED) {
      let executorId: string | null = null;
      try {
        const auditLogs = await channel.guild.fetchAuditLogs({
          type: AuditLogEvent.ChannelDelete,
          limit: 5,
        });
        const match = auditLogs.entries.find(
          (entry) => entry.targetId === channel.id && Date.now() - entry.createdTimestamp < 15_000,
        );
        executorId = match?.executorId || null;
      } catch {
        // Missing ViewAuditLog permission — still log cleanly without actor
      }

      const now = new Date();
      await ctx.prisma.ticket
        .update({
          where: { id: existingTicket.id },
          data: {
            status: TICKET_STATUS.DELETED,
            closedAt: existingTicket.closedAt ?? now,
            closedById: existingTicket.closedById ?? executorId,
            closeReason: existingTicket.closeReason || 'Kênh ticket bị xóa thủ công trên Discord',
          },
        })
        .catch(() => null);

      const catConfig = await ctx.prisma.ticketCategoryConfig
        .findUnique({ where: { guildId_key: { guildId: channel.guildId, key: existingTicket.categoryKey } } })
        .catch(() => null);

      await dispatchSystemLog(ctx.prisma, ctx.client, {
        guildId: channel.guildId,
        category: 'TICKET_LOG',
        action: 'TICKET_DELETED',
        accentColor: 0xef4444,
        title: `🗑️ LOG XÓA TICKET (THỦ CÔNG) – ${existingTicket.ticketCode}`,
        actorId: executorId,
        targetId: existingTicket.creatorId,
        channelId: null,
        result: 'WARNING',
        description: `Kênh ticket **#${channel.name}** (\`${existingTicket.ticketCode}\`) vừa bị xóa trực tiếp trên Discord${executorId ? ` bởi <@${executorId}>` : ''}.`,
        fields: [
          { name: '🎫 Mã Ticket', value: `\`${existingTicket.ticketCode}\``, inline: true },
          { name: '💬 Tên kênh đã xóa', value: `\`#${channel.name}\` (\`${channel.id}\`)`, inline: true },
          { name: '📁 Danh mục', value: catConfig ? `${catConfig.emoji} ${catConfig.label}` : existingTicket.categoryKey, inline: true },
          { name: '👤 Người mở Ticket', value: `<@${existingTicket.creatorId}>`, inline: true },
          { name: '👨‍💻 Staff phụ trách', value: existingTicket.claimedById ? `<@${existingTicket.claimedById}>` : 'Chưa gán', inline: true },
          { name: '📅 Thời gian mở', value: formatDateTimeVN(existingTicket.createdAt), inline: true },
          { name: '📝 Trạng thái trước khi xóa', value: existingTicket.status, inline: true },
        ],
      });
    }
  }

  await dispatchSystemLog(ctx.prisma, ctx.client, {
    guildId: channel.guildId,
    category: 'CHANNEL_LOG',
    action,
    channelId: action === 'CHANNEL_DELETED' ? null : channel.id,
    description: `Kênh **#${channel.name}** (\`${channel.id}\`) — Hành động: \`${action}\`.`,
  });
}

export async function handleGuildBanEvent(action: 'MEMBER_BANNED' | 'MEMBER_UNBANNED', ban: GuildBan, ctx: BotContext): Promise<void> {
  await dispatchSystemLog(ctx.prisma, ctx.client, {
    guildId: ban.guild.id,
    category: 'BAN_LOG',
    action,
    targetId: ban.user.id,
    description: `**${ban.user.tag}** (\`${ban.user.id}\`) — \`${action}\`.${ban.reason ? `\n📝 Lý do: ${ban.reason}` : ''}`,
  });
}

export async function handleReactionAdd(
  reaction: MessageReaction | PartialMessageReaction,
  user: User | PartialUser,
  ctx: BotContext,
): Promise<void> {
  await handleReactionRoleChange(ctx.prisma, reaction, user, true);
}

export async function handleReactionRemove(
  reaction: MessageReaction | PartialMessageReaction,
  user: User | PartialUser,
  ctx: BotContext,
): Promise<void> {
  await handleReactionRoleChange(ctx.prisma, reaction, user, false);
}
