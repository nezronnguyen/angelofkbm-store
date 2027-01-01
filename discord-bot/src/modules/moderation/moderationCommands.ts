import {
  ChatInputCommandInteraction,
  GuildMember,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
  TextChannel,
} from 'discord.js';
import { BotContext, SlashCommand } from '../../types/discord';
import { getOrCreateSettings } from '../../services/settingsService';
import { isStaffMember, validateModerationHierarchy } from '../../utils/permissions';
import { asMessagePayload, asReplyPayload, buildStudioCard } from '../../utils/componentsV2';
import { formatDateTimeVN, formatDuration, parseDurationToSeconds } from '../../utils/time';
import { clearUserWarnings, createModerationRecord, getUserWarnings } from './moderationService';

async function requireModerator(
  interaction: ChatInputCommandInteraction,
  ctx: BotContext,
  requiredPerm?: bigint,
): Promise<GuildMember | null> {
  if (!interaction.guild || !interaction.guildId) {
    await interaction.reply({ content: '❌ Lệnh này chỉ sử dụng trong máy chủ.', flags: MessageFlags.Ephemeral });
    return null;
  }
  const member = interaction.member as GuildMember;
  const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
  const allowed =
    isStaffMember(member, settings) ||
    (requiredPerm ? member.permissions.has(requiredPerm) : member.permissions.has(PermissionFlagsBits.ModerateMembers));
  if (!allowed) {
    await interaction.reply({ content: '❌ Bạn không có quyền thực hiện hành động kiểm duyệt này.', flags: MessageFlags.Ephemeral });
    return null;
  }
  return member;
}

export const warnCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Cảnh cáo thành viên vi phạm và lưu hồ sơ')
    .addUserOption((o) => o.setName('user').setDescription('Thành viên vi phạm').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Lý do cảnh cáo').setRequired(true)),
  async execute(interaction, ctx) {
    const moderator = await requireModerator(interaction, ctx);
    if (!moderator || !interaction.guild || !interaction.guildId) return;

    const targetUser = interaction.options.getUser('user', true);
    const reason = interaction.options.getString('reason', true);
    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (targetMember) {
      const check = validateModerationHierarchy(moderator, targetMember);
      if (!check.ok) {
        await interaction.reply({ content: `❌ ${check.reason}`, flags: MessageFlags.Ephemeral });
        return;
      }
    }

    const record = await createModerationRecord(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      targetUser: { id: targetUser.id, username: targetUser.username, displayName: targetUser.displayName },
      moderatorId: interaction.user.id,
      action: 'WARN',
      reason,
      channelId: interaction.channelId,
    });

    const totalWarnings = (await getUserWarnings(ctx.prisma, interaction.guildId, targetUser.id)).length;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);

    const dmWarnCard = await buildStudioCard({
      settings,
      title: `⚠️ CẢNH CÁO TỪ ${settings.storeName.toUpperCase()}`,
      description: `Bạn đã nhận **Cảnh cáo #${totalWarnings}** (Case #${record.caseNumber}).\n📝 **Lý do:** ${reason}`,
    });
    await targetUser.send(asMessagePayload(dmWarnCard)).catch(() => null);

    const warnCard = await buildStudioCard({
      settings,
      title: `⚠️ ĐÃ CẢNH CÁO – Case #${record.caseNumber}`,
      fields: [
        { label: '👤 **Thành viên**', value: `<@${targetUser.id}>` },
        { label: '📝 **Lý do**', value: reason },
        { label: '📌 **Tổng cảnh cáo đang hiệu lực**', value: `${totalWarnings}` },
      ],
      includeLogo: false,
    });
    await interaction.reply(asReplyPayload(warnCard));
  },
};

export const warningsCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('warnings')
    .setDescription('Xem hoặc xóa cảnh cáo của thành viên')
    .addUserOption((o) => o.setName('user').setDescription('Thành viên cần kiểm tra').setRequired(true))
    .addBooleanOption((o) => o.setName('clear').setDescription('Xóa toàn bộ cảnh cáo đang hiệu lực?').setRequired(false)),
  async execute(interaction, ctx) {
    const moderator = await requireModerator(interaction, ctx);
    if (!moderator || !interaction.guildId) return;

    const target = interaction.options.getUser('user', true);
    const shouldClear = interaction.options.getBoolean('clear') ?? false;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);

    if (shouldClear) {
      const count = await clearUserWarnings(ctx.prisma, interaction.guildId, target.id);
      await interaction.reply({
        content: `✅ Đã gỡ **${count}** cảnh cáo của <@${target.id}>.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const list = await getUserWarnings(ctx.prisma, interaction.guildId, target.id);
    const lines = list.map(
      (w) => `**Case #${w.caseNumber}** • Bởi <@${w.moderatorId}> (${formatDateTimeVN(w.createdAt)})\n└ ${w.reason}`,
    );

    const listCard = await buildStudioCard({
      settings,
      title: `📋 DANH SÁCH CẢNH CÁO – ${target.username}`,
      description: lines.join('\n\n') || '✅ Thành viên này không có cảnh cáo nào đang hiệu lực.',
      includeLogo: false,
    });
    await interaction.reply(asReplyPayload(listCard, true));
  },
};

export const timeoutCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('Tạm khóa giao tiếp (Timeout) thành viên')
    .addUserOption((o) => o.setName('user').setDescription('Thành viên').setRequired(true))
    .addStringOption((o) => o.setName('duration').setDescription('Thời lượng (vd: 10m, 1h, 1d, tối đa 28d)').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Lý do timeout').setRequired(true)),
  async execute(interaction, ctx) {
    const moderator = await requireModerator(interaction, ctx, PermissionFlagsBits.ModerateMembers);
    if (!moderator || !interaction.guild || !interaction.guildId) return;

    const targetUser = interaction.options.getUser('user', true);
    const durationRaw = interaction.options.getString('duration', true);
    const reason = interaction.options.getString('reason', true);
    const seconds = parseDurationToSeconds(durationRaw);

    if (!seconds || seconds > 28 * 86400) {
      await interaction.reply({ content: '❌ Thời lượng không hợp lệ (vd: `10m`, `2h`, `1d`; tối đa 28 ngày).', flags: MessageFlags.Ephemeral });
      return;
    }

    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (!targetMember) {
      await interaction.reply({ content: '❌ Không tìm thấy thành viên trong server.', flags: MessageFlags.Ephemeral });
      return;
    }

    const check = validateModerationHierarchy(moderator, targetMember);
    if (!check.ok) {
      await interaction.reply({ content: `❌ ${check.reason}`, flags: MessageFlags.Ephemeral });
      return;
    }

    await targetMember.timeout(seconds * 1000, `${reason} (By ${interaction.user.tag})`);
    const record = await createModerationRecord(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      targetUser: { id: targetUser.id, username: targetUser.username, displayName: targetUser.displayName },
      moderatorId: interaction.user.id,
      action: 'TIMEOUT',
      reason,
      durationSeconds: seconds,
      channelId: interaction.channelId,
    });

    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const toCard = await buildStudioCard({
      settings,
      title: `⏳ ĐÃ TIMEOUT – Case #${record.caseNumber}`,
      fields: [
        { label: '👤 **Thành viên**', value: `<@${targetUser.id}>` },
        { label: '⏱️ **Thời lượng**', value: formatDuration(seconds) },
        { label: '📝 **Lý do**', value: reason },
      ],
      includeLogo: false,
    });
    await interaction.reply(asReplyPayload(toCard));
  },
};

export const untimeoutCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('untimeout')
    .setDescription('Gỡ lệnh Timeout cho thành viên')
    .addUserOption((o) => o.setName('user').setDescription('Thành viên').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Lý do gỡ timeout').setRequired(false)),
  async execute(interaction, ctx) {
    const moderator = await requireModerator(interaction, ctx, PermissionFlagsBits.ModerateMembers);
    if (!moderator || !interaction.guild || !interaction.guildId) return;

    const targetUser = interaction.options.getUser('user', true);
    const reason = interaction.options.getString('reason') || 'Gỡ timeout bởi nhân sự';
    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (!targetMember) {
      await interaction.reply({ content: '❌ Không tìm thấy thành viên.', flags: MessageFlags.Ephemeral });
      return;
    }

    await targetMember.timeout(null, `${reason} (By ${interaction.user.tag})`);
    const record = await createModerationRecord(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      targetUser: { id: targetUser.id, username: targetUser.username, displayName: targetUser.displayName },
      moderatorId: interaction.user.id,
      action: 'UNTIMEOUT',
      reason,
      channelId: interaction.channelId,
    });

    await interaction.reply(`✅ Đã gỡ Timeout cho <@${targetUser.id}> (Case #${record.caseNumber}).`);
  },
};

export const kickCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Đuổi thành viên khỏi server')
    .addUserOption((o) => o.setName('user').setDescription('Thành viên').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Lý do kick').setRequired(true)),
  async execute(interaction, ctx) {
    const moderator = await requireModerator(interaction, ctx, PermissionFlagsBits.KickMembers);
    if (!moderator || !interaction.guild || !interaction.guildId) return;

    const targetUser = interaction.options.getUser('user', true);
    const reason = interaction.options.getString('reason', true);
    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (!targetMember) {
      await interaction.reply({ content: '❌ Không tìm thấy thành viên.', flags: MessageFlags.Ephemeral });
      return;
    }

    const check = validateModerationHierarchy(moderator, targetMember);
    if (!check.ok || !targetMember.kickable) {
      await interaction.reply({ content: `❌ ${check.reason || 'Bot không thể kick thành viên này.'}`, flags: MessageFlags.Ephemeral });
      return;
    }

    await targetMember.kick(`${reason} (By ${interaction.user.tag})`);
    const record = await createModerationRecord(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      targetUser: { id: targetUser.id, username: targetUser.username, displayName: targetUser.displayName },
      moderatorId: interaction.user.id,
      action: 'KICK',
      reason,
      channelId: interaction.channelId,
    });

    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const kickCard = await buildStudioCard({
      settings,
      title: `👢 ĐÃ KICK THÀNH VIÊN – Case #${record.caseNumber}`,
      fields: [
        { label: '👤 **Thành viên**', value: `${targetUser.tag} (\`${targetUser.id}\`)` },
        { label: '📝 **Lý do**', value: reason },
      ],
      includeLogo: false,
    });
    await interaction.reply(asReplyPayload(kickCard));
  },
};

export const banCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Cấm (Ban) thành viên khỏi server')
    .addUserOption((o) => o.setName('user').setDescription('Thành viên').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Lý do ban').setRequired(true))
    .addIntegerOption((o) => o.setName('delete_days').setDescription('Xóa tin nhắn trong N ngày (0-7)').setMinValue(0).setMaxValue(7)),
  async execute(interaction, ctx) {
    const moderator = await requireModerator(interaction, ctx, PermissionFlagsBits.BanMembers);
    if (!moderator || !interaction.guild || !interaction.guildId) return;

    const targetUser = interaction.options.getUser('user', true);
    const reason = interaction.options.getString('reason', true);
    const deleteDays = interaction.options.getInteger('delete_days') ?? 0;

    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (targetMember) {
      const check = validateModerationHierarchy(moderator, targetMember);
      if (!check.ok || !targetMember.bannable) {
        await interaction.reply({ content: `❌ ${check.reason || 'Bot không thể ban thành viên này.'}`, flags: MessageFlags.Ephemeral });
        return;
      }
    }

    await interaction.guild.members.ban(targetUser.id, {
      reason: `${reason} (By ${interaction.user.tag})`,
      deleteMessageSeconds: deleteDays * 86400,
    });

    const record = await createModerationRecord(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      targetUser: { id: targetUser.id, username: targetUser.username, displayName: targetUser.displayName },
      moderatorId: interaction.user.id,
      action: 'BAN',
      reason,
      channelId: interaction.channelId,
    });

    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const banCard = await buildStudioCard({
      settings,
      title: `🔨 ĐÃ BAN THÀNH VIÊN – Case #${record.caseNumber}`,
      fields: [
        { label: '👤 **Thành viên**', value: `${targetUser.tag} (\`${targetUser.id}\`)` },
        { label: '📝 **Lý do**', value: reason },
      ],
      includeLogo: false,
    });
    await interaction.reply(asReplyPayload(banCard));
  },
};

export const unbanCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Gỡ lệnh cấm (Unban) cho người dùng theo Discord ID')
    .addStringOption((o) => o.setName('user_id').setDescription('Discord User ID cần gỡ ban').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Lý do gỡ ban').setRequired(false)),
  async execute(interaction, ctx) {
    const moderator = await requireModerator(interaction, ctx, PermissionFlagsBits.BanMembers);
    if (!moderator || !interaction.guild || !interaction.guildId) return;

    const userId = interaction.options.getString('user_id', true).trim();
    const reason = interaction.options.getString('reason') || 'Gỡ ban bởi quản trị viên';

    try {
      const user = await interaction.guild.members.unban(userId, `${reason} (By ${interaction.user.tag})`);
      const record = await createModerationRecord(ctx.prisma, ctx.client, {
        guildId: interaction.guildId,
        targetUser: { id: userId, username: user?.username || userId },
        moderatorId: interaction.user.id,
        action: 'UNBAN',
        reason,
        channelId: interaction.channelId,
      });

      await interaction.reply(`✅ Đã gỡ Ban cho người dùng \`${userId}\` (Case #${record.caseNumber}).`);
    } catch (err) {
      await interaction.reply({
        content: `❌ Không thể gỡ ban \`${userId}\`: ${err instanceof Error ? err.message : String(err)}`,
        flags: MessageFlags.Ephemeral,
      });
    }
  },
};

export const clearCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('clear')
    .setDescription('Xóa nhanh nhiều tin nhắn trong kênh hiện tại (1-100)')
    .addIntegerOption((o) => o.setName('amount').setDescription('Số lượng tin nhắn (1-100)').setMinValue(1).setMaxValue(100).setRequired(true))
    .addUserOption((o) => o.setName('user').setDescription('Chỉ xóa tin nhắn của người dùng này (tùy chọn)').setRequired(false)),
  async execute(interaction, ctx) {
    const moderator = await requireModerator(interaction, ctx, PermissionFlagsBits.ManageMessages);
    if (!moderator || !interaction.guildId) return;

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const amount = interaction.options.getInteger('amount', true);
    const filterUser = interaction.options.getUser('user');
    const channel = interaction.channel as TextChannel;

    const fetched = await channel.messages.fetch({ limit: Math.min(100, filterUser ? 100 : amount) });
    const toDelete = filterUser
      ? fetched.filter((m) => m.author.id === filterUser.id).first(amount)
      : fetched.first(amount);

    const deleted = await channel.bulkDelete(toDelete, true);

    await createModerationRecord(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      targetUser: { id: filterUser?.id || interaction.user.id, username: filterUser?.username || interaction.user.username },
      moderatorId: interaction.user.id,
      action: 'CLEAR',
      reason: `Xóa ${deleted.size} tin nhắn trong #${channel.name}${filterUser ? ` của ${filterUser.tag}` : ''}`,
      channelId: channel.id,
    });

    await interaction.editReply(`🧹 Đã xóa **${deleted.size}** tin nhắn thành công!`);
  },
};

export const lockCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('lock')
    .setDescription('Khóa kênh chat (ngăn @everyone gửi tin nhắn)')
    .addChannelOption((o) => o.setName('channel').setDescription('Kênh cần khóa (mặc định: kênh hiện tại)').setRequired(false))
    .addStringOption((o) => o.setName('reason').setDescription('Lý do khóa kênh').setRequired(false)),
  async execute(interaction, ctx) {
    const moderator = await requireModerator(interaction, ctx, PermissionFlagsBits.ManageChannels);
    if (!moderator || !interaction.guild || !interaction.guildId) return;

    const channel = (interaction.options.getChannel('channel') || interaction.channel) as TextChannel;
    const reason = interaction.options.getString('reason') || 'Khóa kênh bởi nhân sự quản trị';

    await channel.permissionOverwrites.edit(interaction.guild.id, { SendMessages: false }, { reason });
    const record = await createModerationRecord(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      targetUser: { id: interaction.user.id, username: interaction.user.username },
      moderatorId: interaction.user.id,
      action: 'LOCK',
      reason: `Khóa kênh #${channel.name}: ${reason}`,
      channelId: channel.id,
    });

    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const lockCard = await buildStudioCard({
      settings,
      title: `🔒 KÊNH ĐÃ BỊ KHÓA – Case #${record.caseNumber}`,
      description: `Kênh <#${channel.id}> đã được khóa bởi <@${interaction.user.id}>.\n📝 **Lý do:** ${reason}`,
      includeLogo: false,
    });
    await interaction.reply(asReplyPayload(lockCard));
  },
};

export const unlockCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('unlock')
    .setDescription('Mở khóa kênh chat cho @everyone')
    .addChannelOption((o) => o.setName('channel').setDescription('Kênh cần mở khóa (mặc định: kênh hiện tại)').setRequired(false))
    .addStringOption((o) => o.setName('reason').setDescription('Lý do mở khóa').setRequired(false)),
  async execute(interaction, ctx) {
    const moderator = await requireModerator(interaction, ctx, PermissionFlagsBits.ManageChannels);
    if (!moderator || !interaction.guild || !interaction.guildId) return;

    const channel = (interaction.options.getChannel('channel') || interaction.channel) as TextChannel;
    const reason = interaction.options.getString('reason') || 'Mở khóa kênh bởi nhân sự quản trị';

    await channel.permissionOverwrites.edit(interaction.guild.id, { SendMessages: null }, { reason });
    const record = await createModerationRecord(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      targetUser: { id: interaction.user.id, username: interaction.user.username },
      moderatorId: interaction.user.id,
      action: 'UNLOCK',
      reason: `Mở khóa kênh #${channel.name}: ${reason}`,
      channelId: channel.id,
    });

    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const unlockCard = await buildStudioCard({
      settings,
      title: `🔓 KÊNH ĐÃ ĐƯỢC MỞ KHÓA – Case #${record.caseNumber}`,
      description: `Kênh <#${channel.id}> đã được mở khóa bởi <@${interaction.user.id}>.\n📝 **Lý do:** ${reason}`,
      includeLogo: false,
    });
    await interaction.reply(asReplyPayload(unlockCard));
  },
};

export const moderationCommands: SlashCommand[] = [
  warnCommand,
  warningsCommand,
  timeoutCommand,
  untimeoutCommand,
  kickCommand,
  banCommand,
  unbanCommand,
  clearCommand,
  lockCommand,
  unlockCommand,
];
