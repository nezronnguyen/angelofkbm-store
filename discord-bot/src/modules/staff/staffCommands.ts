import { GuildMember, MessageFlags, SlashCommandBuilder } from 'discord.js';
import { SlashCommand } from '../../types/discord';
import { getOrCreateSettings } from '../../services/settingsService';
import { isAdminMember, isStaffMember, validateRoleManageable } from '../../utils/permissions';
import { asEditReplyPayload, buildStudioCard } from '../../utils/componentsV2';
import { formatVND } from '../../utils/format';
import { formatDateTimeVN, formatDuration } from '../../utils/time';
import { dispatchSystemLog } from '../logging/loggingService';
import {
  addStaffMember,
  getStaffHistory,
  getStaffMetrics,
  listActiveStaffWithStats,
  removeStaffMember,
} from './staffService';

export const staffAddCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('staff-add')
    .setDescription('Thêm nhân sự mới vào đội ngũ AngelOfBKM Store (Admin)')
    .addUserOption((o) => o.setName('user').setDescription('Thành viên').setRequired(true))
    .addStringOption((o) => o.setName('title').setDescription('Chức vụ (vd: Support Staff, Moderator, Developer)').setRequired(true))
    .addRoleOption((o) => o.setName('role').setDescription('Discord Role cấp cho nhân sự (tùy chọn)').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guild || !interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isAdminMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Quản trị viên mới có thể thêm nhân sự.', flags: MessageFlags.Ephemeral });
      return;
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const targetUser = interaction.options.getUser('user', true);
    const title = interaction.options.getString('title', true);
    const roleOption = interaction.options.getRole('role');
    const roleId = roleOption?.id || settings.defaultStaffRoleId || null;

    let roleNote = '';
    if (roleId) {
      const role = interaction.guild.roles.cache.get(roleId);
      const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
      if (role && targetMember) {
        const check = validateRoleManageable(interaction.guild, role, interaction.member as GuildMember);
        if (check.ok) {
          await targetMember.roles.add(role, `Added to AngelOfBKM Staff by ${interaction.user.tag}`).catch(() => null);
          roleNote = `\n🎭 Đã gán role: <@&${role.id}>`;
        } else {
          roleNote = `\n⚠️ Không thể gán role: ${check.reason}`;
        }
      }
    }

    await addStaffMember(ctx.prisma, {
      guildId: interaction.guildId,
      user: {
        id: targetUser.id,
        username: targetUser.username,
        displayName: targetUser.displayName,
        avatarUrl: targetUser.displayAvatarURL(),
      },
      roleTitle: title,
      discordRoleId: roleId,
      addedById: interaction.user.id,
    });

    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      category: 'STAFF_LOG',
      action: 'STAFF_ADDED',
      actorId: interaction.user.id,
      targetId: targetUser.id,
      description: `Đã bổ nhiệm <@${targetUser.id}> vào vị trí **${title}**.${roleNote}`,
    });

    await interaction.editReply(`✅ Đã thêm <@${targetUser.id}> vào đội ngũ nhân sự với chức vụ **${title}**.${roleNote}`);
  },
};

export const staffRemoveCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('staff-remove')
    .setDescription('Gỡ thành viên khỏi đội ngũ nhân sự (Admin)')
    .addUserOption((o) => o.setName('user').setDescription('Nhân sự cần gỡ').setRequired(true))
    .addBooleanOption((o) => o.setName('remove_role').setDescription('Gỡ luôn Discord Staff Role?').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guild || !interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isAdminMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Quản trị viên mới có thể gỡ nhân sự.', flags: MessageFlags.Ephemeral });
      return;
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const targetUser = interaction.options.getUser('user', true);
    const removeRole = interaction.options.getBoolean('remove_role') ?? true;

    try {
      const removed = await removeStaffMember(ctx.prisma, interaction.guildId, targetUser.id, interaction.user.id);
      if (removeRole && removed.discordRoleId) {
        const role = interaction.guild.roles.cache.get(removed.discordRoleId);
        const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
        if (role && member && validateRoleManageable(interaction.guild, role, interaction.member as GuildMember).ok) {
          await member.roles.remove(role, `Removed from AngelOfBKM Staff by ${interaction.user.tag}`).catch(() => null);
        }
      }

      await dispatchSystemLog(ctx.prisma, ctx.client, {
        guildId: interaction.guildId,
        category: 'STAFF_LOG',
        action: 'STAFF_REMOVED',
        actorId: interaction.user.id,
        targetId: targetUser.id,
        description: `Đã gỡ <@${targetUser.id}> khỏi danh sách nhân sự (${removed.roleTitle}).`,
      });

      await interaction.editReply(`✅ Đã gỡ <@${targetUser.id}> khỏi đội ngũ nhân sự **${settings.storeName}**.`);
    } catch (err) {
      await interaction.editReply(`❌ ${err instanceof Error ? err.message : String(err)}`);
    }
  },
};

export const staffInfoCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('staff-info')
    .setDescription('Xem hồ sơ & hiệu suất làm việc của nhân sự')
    .addUserOption((o) => o.setName('user').setDescription('Nhân sự (mặc định: bạn)').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    await interaction.deferReply();

    const target = interaction.options.getUser('user') || interaction.user;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const metrics = await getStaffMetrics(ctx.prisma, interaction.guildId, target.id);

    const card = await buildStudioCard({
      settings,
      title: `🛡️ HỒ SƠ NHÂN SỰ – ${target.username}`,
      subtitle: `> 👤 <@${target.id}> • **${metrics.roleTitle}** • ${metrics.isActive ? '🟢 Đang hoạt động' : '⚪ Không hoạt động'}`,
      customThumbnailUrl: target.displayAvatarURL(),
      fields: [
        { label: '🎫 **Ticket đã nhận / hoàn tất**', value: `**${metrics.ticketsHandled}** nhận • **${metrics.ticketsCompleted}** hoàn tất` },
        { label: '⏱️ **Thời gian xử lý TB**', value: metrics.avgHandlingSeconds > 0 ? formatDuration(metrics.avgHandlingSeconds) : 'N/A' },
        { label: '🛒 **Đơn hỗ trợ thành công**', value: `**${metrics.assistedPurchases}** đơn (**${formatVND(metrics.assistedRevenue, 'đ')}**)` },
        {
          label: '⭐ **Đánh giá khách hàng**',
          value: metrics.averageRating !== null ? `${metrics.averageRating}/5 (${metrics.feedbackCount} lượt)` : 'Chưa có',
        },
        { label: '📋 **Tổng hoạt động ghi nhận**', value: `${metrics.totalActivities}` },
      ],
    });

    await interaction.editReply(asEditReplyPayload(card));
  },
};

export const staffListCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('staff-list')
    .setDescription('Xem danh sách đội ngũ nhân sự AngelOfBKM Store'),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    await interaction.deferReply();

    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const list = await listActiveStaffWithStats(ctx.prisma, interaction.guildId);

    const desc =
      list.length > 0
        ? list
            .map(
              (s, i) =>
                `**${i + 1}.** <@${s.userId}> — **${s.roleTitle}**\n└ 🎫 ${s.ticketsCompleted}/${s.ticketsHandled} tickets • 🛒 ${s.assistedPurchases} đơn • ⭐ ${s.averageRating ?? 'N/A'}`,
            )
            .join('\n\n')
        : '*Chưa có nhân sự nào được đăng ký. Admin hãy dùng `/staff-add` để thêm.*';

    const card = await buildStudioCard({
      settings,
      title: `👥 ĐỘI NGŨ NHÂN SỰ – ${settings.storeName.toUpperCase()}`,
      description: desc,
    });

    await interaction.editReply(asEditReplyPayload(card));
  },
};

export const staffStatsCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('staff-stats')
    .setDescription('Bảng thống kê hiệu suất toàn đội ngũ nhân sự'),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isStaffMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Staff/Admin mới có thể xem bảng KPI nhân sự.', flags: MessageFlags.Ephemeral });
      return;
    }

    await interaction.deferReply();
    const list = await listActiveStaffWithStats(ctx.prisma, interaction.guildId);
    list.sort((a, b) => b.ticketsCompleted + b.assistedPurchases * 2 - (a.ticketsCompleted + a.assistedPurchases * 2));

    const lines = list.map(
      (s, i) =>
        `**#${i + 1}** <@${s.userId}> (*${s.roleTitle}*)\n` +
        `└ 🎫 Nhận: **${s.ticketsHandled}** | Xong: **${s.ticketsCompleted}** | TB: **${s.avgHandlingSeconds ? formatDuration(s.avgHandlingSeconds) : 'N/A'}**\n` +
        `└ 🛒 Hỗ trợ mua: **${s.assistedPurchases}** (${formatVND(s.assistedRevenue, 'đ')}) | ⭐ **${s.averageRating ?? 'N/A'}** (${s.feedbackCount})`,
    );

    const card = await buildStudioCard({
      settings,
      title: '📊 THỐNG KÊ HIỆU SUẤT NHÂN SỰ – ANGELOFBKM',
      description: lines.join('\n\n') || '*Chưa có dữ liệu thống kê nhân sự.*',
    });

    await interaction.editReply(asEditReplyPayload(card));
  },
};

export const staffHistoryCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('staff-history')
    .setDescription('Xem lịch sử hoạt động của nhân sự')
    .addUserOption((o) => o.setName('user').setDescription('Lọc theo nhân sự').setRequired(false))
    .addIntegerOption((o) => o.setName('limit').setDescription('Số dòng hiển thị (1-25)').setMinValue(1).setMaxValue(25)),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isStaffMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Staff/Admin mới có thể xem lịch sử nhân sự.', flags: MessageFlags.Ephemeral });
      return;
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const target = interaction.options.getUser('user');
    const limit = interaction.options.getInteger('limit') ?? 15;
    const history = await getStaffHistory(ctx.prisma, interaction.guildId, target?.id, limit);

    const lines = history.map(
      (h) =>
        `• \`[${h.actionType}]\` <@${h.staffUserId}> — ${h.details || 'Không có mô tả'}\n  *${formatDateTimeVN(h.createdAt)}*`,
    );

    const card = await buildStudioCard({
      settings,
      title: target ? `📜 LỊCH SỬ HOẠT ĐỘNG – ${target.username}` : '📜 LỊCH SỬ HOẠT ĐỘNG NHÂN SỰ',
      description: lines.join('\n') || '*Chưa có lịch sử hoạt động nào.*',
      includeLogo: false,
    });

    await interaction.editReply(asEditReplyPayload(card));
  },
};

export const staffCommands: SlashCommand[] = [
  staffAddCommand,
  staffRemoveCommand,
  staffInfoCommand,
  staffListCommand,
  staffStatsCommand,
  staffHistoryCommand,
];
