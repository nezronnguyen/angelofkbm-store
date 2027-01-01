import { ChannelType, GuildMember, MessageFlags, SlashCommandBuilder, TextChannel } from 'discord.js';
import { SlashCommand } from '../../types/discord';
import { getOrCreateSettings } from '../../services/settingsService';
import { deployPersistentPanel } from '../../services/panelService';
import { isAdminMember, validateRoleManageable } from '../../utils/permissions';
import { createBrandEmbed } from '../../utils/brand';
import { dispatchSystemLog } from '../logging/loggingService';
import { RolePanelConfig } from './autoRoleService';

export const roleConfigCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('role-config')
    .setDescription('Cấu hình các Role tự động (Auto Join, Verified, Customer, Staff)')
    .addRoleOption((o) => o.setName('auto_join').setDescription('Role tự động gán khi thành viên mới tham gia').setRequired(false))
    .addRoleOption((o) => o.setName('verified').setDescription('Role Verified sau khi xác minh').setRequired(false))
    .addRoleOption((o) => o.setName('customer').setDescription('Role Customer tự động gán sau khi mua hàng thành công').setRequired(false))
    .addRoleOption((o) => o.setName('staff').setDescription('Role Staff mặc định').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guild || !interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isAdminMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Quản trị viên mới có thể cấu hình Auto Role.', flags: MessageFlags.Ephemeral });
      return;
    }

    const autoJoin = interaction.options.getRole('auto_join');
    const verified = interaction.options.getRole('verified');
    const customer = interaction.options.getRole('customer');
    const staff = interaction.options.getRole('staff');

    const rolesToCheck = [autoJoin, verified, customer, staff].filter(Boolean);
    for (const r of rolesToCheck) {
      const fullRole = interaction.guild.roles.cache.get(r!.id);
      if (fullRole) {
        const check = validateRoleManageable(interaction.guild, fullRole, interaction.member as GuildMember);
        if (!check.ok) {
          await interaction.reply({ content: `❌ ${check.reason}`, flags: MessageFlags.Ephemeral });
          return;
        }
      }
    }

    const updated = await ctx.prisma.botSettings.update({
      where: { guildId: interaction.guildId },
      data: {
        ...(autoJoin ? { autoRoleId: autoJoin.id } : {}),
        ...(verified ? { verifiedRoleId: verified.id } : {}),
        ...(customer ? { customerRoleId: customer.id } : {}),
        ...(staff ? { defaultStaffRoleId: staff.id } : {}),
      },
    });

    const embed = createBrandEmbed(updated, {
      colorType: 'success',
      title: '🎭 CẤU HÌNH AUTOMATIC ROLES',
    }).addFields(
      { name: '📥 Auto Role on Join', value: updated.autoRoleId ? `<@&${updated.autoRoleId}>` : 'Chưa đặt', inline: true },
      { name: '✅ Verified Role', value: updated.verifiedRoleId ? `<@&${updated.verifiedRoleId}>` : 'Chưa đặt', inline: true },
      { name: '🛒 Customer Role', value: updated.customerRoleId ? `<@&${updated.customerRoleId}>` : 'Chưa đặt', inline: true },
      { name: '🛡️ Default Staff Role', value: updated.defaultStaffRoleId ? `<@&${updated.defaultStaffRoleId}>` : 'Chưa đặt', inline: true },
    );

    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      category: 'ADMIN_ACTION_LOG',
      action: 'ROLE_CONFIG_UPDATED',
      actorId: interaction.user.id,
      description: 'Đã cập nhật cấu hình Automatic Roles.',
    });

    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  },
};

export const roleAddCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('role-add')
    .setDescription('Cấp Role cho thành viên (kiểm tra thứ bậc quyền)')
    .addUserOption((o) => o.setName('user').setDescription('Thành viên').setRequired(true))
    .addRoleOption((o) => o.setName('role').setDescription('Role cần cấp').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Lý do').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guild || !interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isAdminMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Quản trị viên mới có thể dùng lệnh này.', flags: MessageFlags.Ephemeral });
      return;
    }

    const user = interaction.options.getUser('user', true);
    const roleOpt = interaction.options.getRole('role', true);
    const reason = interaction.options.getString('reason') || `Assigned by ${interaction.user.tag}`;
    const role = interaction.guild.roles.cache.get(roleOpt.id);
    if (!role) {
      await interaction.reply({ content: '❌ Role không tồn tại.', flags: MessageFlags.Ephemeral });
      return;
    }

    const check = validateRoleManageable(interaction.guild, role, interaction.member as GuildMember);
    if (!check.ok) {
      await interaction.reply({ content: `❌ ${check.reason}`, flags: MessageFlags.Ephemeral });
      return;
    }

    const target = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (!target) {
      await interaction.reply({ content: '❌ Không tìm thấy thành viên trong server.', flags: MessageFlags.Ephemeral });
      return;
    }

    await target.roles.add(role, reason);
    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      category: 'ROLE_LOG',
      action: 'ROLE_ADDED',
      actorId: interaction.user.id,
      targetId: target.id,
      description: `Đã cấp role <@&${role.id}> cho <@${target.id}>. Lý do: ${reason}`,
    });

    await interaction.reply({ content: `✅ Đã cấp role <@&${role.id}> cho <@${target.id}>.`, flags: MessageFlags.Ephemeral });
  },
};

export const roleRemoveCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('role-remove')
    .setDescription('Gỡ Role khỏi thành viên (kiểm tra thứ bậc quyền)')
    .addUserOption((o) => o.setName('user').setDescription('Thành viên').setRequired(true))
    .addRoleOption((o) => o.setName('role').setDescription('Role cần gỡ').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Lý do').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guild || !interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isAdminMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Quản trị viên mới có thể dùng lệnh này.', flags: MessageFlags.Ephemeral });
      return;
    }

    const user = interaction.options.getUser('user', true);
    const roleOpt = interaction.options.getRole('role', true);
    const reason = interaction.options.getString('reason') || `Removed by ${interaction.user.tag}`;
    const role = interaction.guild.roles.cache.get(roleOpt.id);
    if (!role) {
      await interaction.reply({ content: '❌ Role không tồn tại.', flags: MessageFlags.Ephemeral });
      return;
    }

    const check = validateRoleManageable(interaction.guild, role, interaction.member as GuildMember);
    if (!check.ok) {
      await interaction.reply({ content: `❌ ${check.reason}`, flags: MessageFlags.Ephemeral });
      return;
    }

    const target = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (!target) {
      await interaction.reply({ content: '❌ Không tìm thấy thành viên trong server.', flags: MessageFlags.Ephemeral });
      return;
    }

    await target.roles.remove(role, reason);
    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      category: 'ROLE_LOG',
      action: 'ROLE_REMOVED',
      actorId: interaction.user.id,
      targetId: target.id,
      description: `Đã gỡ role <@&${role.id}> khỏi <@${target.id}>. Lý do: ${reason}`,
    });

    await interaction.reply({ content: `✅ Đã gỡ role <@&${role.id}> khỏi <@${target.id}>.`, flags: MessageFlags.Ephemeral });
  },
};

export const rolePanelCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('role-panel')
    .setDescription('Tạo bảng nhận Role tự động (Button / Select Menu / Reaction / Verify)')
    .addStringOption((o) =>
      o
        .setName('mode')
        .setDescription('Loại bảng Role')
        .setRequired(true)
        .addChoices(
          { name: 'Button Role (Nút bấm)', value: 'BUTTON' },
          { name: 'Select Menu Role (Danh sách chọn)', value: 'SELECT' },
          { name: 'Reaction Role (Thả cảm xúc)', value: 'REACTION' },
          { name: 'Verification Role (Xác minh thành viên)', value: 'VERIFY' },
        ),
    )
    .addChannelOption((o) => o.setName('channel').setDescription('Kênh gửi bảng Role').addChannelTypes(ChannelType.GuildText).setRequired(true))
    .addStringOption((o) => o.setName('title').setDescription('Tiêu đề bảng').setRequired(true))
    .addStringOption((o) => o.setName('description').setDescription('Mô tả hướng dẫn').setRequired(true))
    .addRoleOption((o) => o.setName('role1').setDescription('Role 1').setRequired(false))
    .addStringOption((o) => o.setName('emoji1').setDescription('Emoji cho Role 1 (vd: 🎮)').setRequired(false))
    .addRoleOption((o) => o.setName('role2').setDescription('Role 2').setRequired(false))
    .addStringOption((o) => o.setName('emoji2').setDescription('Emoji cho Role 2').setRequired(false))
    .addRoleOption((o) => o.setName('role3').setDescription('Role 3').setRequired(false))
    .addStringOption((o) => o.setName('emoji3').setDescription('Emoji cho Role 3').setRequired(false))
    .addRoleOption((o) => o.setName('role4').setDescription('Role 4').setRequired(false))
    .addStringOption((o) => o.setName('emoji4').setDescription('Emoji cho Role 4').setRequired(false))
    .addRoleOption((o) => o.setName('role5').setDescription('Role 5').setRequired(false))
    .addStringOption((o) => o.setName('emoji5').setDescription('Emoji cho Role 5').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guild || !interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isAdminMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Quản trị viên mới có thể tạo Role Panel.', flags: MessageFlags.Ephemeral });
      return;
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const mode = interaction.options.getString('mode', true) as RolePanelConfig['mode'];
    const channel = interaction.options.getChannel('channel', true) as TextChannel;
    const title = interaction.options.getString('title', true);
    const description = interaction.options.getString('description', true);

    const items: RolePanelConfig['items'] = [];
    for (let i = 1; i <= 5; i++) {
      const r = interaction.options.getRole(`role${i}`);
      const emoji = interaction.options.getString(`emoji${i}`) || undefined;
      if (r) {
        const fullRole = interaction.guild.roles.cache.get(r.id);
        if (fullRole) {
          const check = validateRoleManageable(interaction.guild, fullRole, interaction.member as GuildMember);
          if (!check.ok) {
            await interaction.editReply(`❌ ${check.reason}`);
            return;
          }
        }
        items.push({ roleId: r.id, label: r.name, emoji });
      }
    }

    if (mode !== 'VERIFY' && items.length === 0) {
      await interaction.editReply('❌ Vui lòng chọn ít nhất 1 Role (`role1`..`role5`) cho chế độ này.');
      return;
    }

    const panelId = `rp_${Date.now()}`;
    const panelConfig: RolePanelConfig = { panelId, mode, title, description, items };
    const saved = await deployPersistentPanel(ctx.prisma, channel, 'ROLE', panelConfig as unknown as Record<string, unknown>);

    // Persist individual RoleConfigurations & attach reactions if REACTION mode
    const sentMessage = await channel.messages.fetch(saved.messageId).catch(() => null);
    for (const item of items) {
      await ctx.prisma.roleConfiguration.create({
        data: {
          guildId: interaction.guildId,
          type: mode === 'REACTION' ? 'REACTION_ROLE' : mode === 'SELECT' ? 'SELECT_PANEL' : 'BUTTON_PANEL',
          roleId: item.roleId,
          panelId,
          channelId: channel.id,
          messageId: saved.messageId,
          emoji: item.emoji || '✨',
          label: item.label,
        },
      });
      if (mode === 'REACTION' && sentMessage) {
        await sentMessage.react(item.emoji || '✨').catch(() => null);
      }
    }

    await interaction.editReply(`✅ Đã triển khai bảng **${mode} Role Panel** tại <#${channel.id}>!`);
  },
};

export const autoRoleCommands: SlashCommand[] = [
  roleConfigCommand,
  roleAddCommand,
  roleRemoveCommand,
  rolePanelCommand,
];
