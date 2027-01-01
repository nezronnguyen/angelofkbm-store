import { ChannelType, GuildMember, MessageFlags, SlashCommandBuilder, TextChannel } from 'discord.js';
import { SlashCommand } from '../../types/discord';
import { getFiveMConfig, getOrCreateSettings } from '../../services/settingsService';
import { deployPersistentPanel } from '../../services/panelService';
import { isAdminMember, isStaffMember } from '../../utils/permissions';
import { createBrandEmbed } from '../../utils/brand';
import { fivemAdapter } from './fivemAdapter';

export const fivemCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('fivem')
    .setDescription('Quản lý module tích hợp FiveM RP (tùy chọn & độc lập)')
    .addSubcommand((s) =>
      s
        .setName('config')
        .setDescription('Bật/tắt và cấu hình module FiveM RP (Admin)')
        .addBooleanOption((o) => o.setName('enabled').setDescription('Bật hoặc tắt module FiveM RP').setRequired(false))
        .addChannelOption((o) => o.setName('review_channel').setDescription('Kênh duyệt đơn FiveM RP').addChannelTypes(ChannelType.GuildText))
        .addChannelOption((o) => o.setName('announcement_channel').setDescription('Kênh thông báo Server FiveM RP').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
        .addRoleOption((o) => o.setName('whitelist_role').setDescription('Role Whitelist'))
        .addRoleOption((o) => o.setName('lspd_role').setDescription('Role LSPD'))
        .addRoleOption((o) => o.setName('ems_role').setDescription('Role EMS'))
        .addRoleOption((o) => o.setName('staff_role').setDescription('Role FiveM Staff'))
        .addStringOption((o) => o.setName('api_url').setDescription('Webhook/REST API Endpoint của Server FiveM (tùy chọn)')),
    )
    .addSubcommand((s) =>
      s
        .setName('panel')
        .setDescription('Triển khai bảng FiveM RP Portal vào kênh chỉ định (Admin)')
        .addChannelOption((o) => o.setName('channel').setDescription('Kênh đặt bảng FiveM RP').addChannelTypes(ChannelType.GuildText).setRequired(true)),
    )
    .addSubcommand((s) =>
      s
        .setName('announce')
        .setDescription('Đăng thông báo Server FiveM RP')
        .addStringOption((o) => o.setName('title').setDescription('Tiêu đề').setRequired(true))
        .addStringOption((o) => o.setName('message').setDescription('Nội dung (\\n xuống dòng)').setRequired(true))
        .addChannelOption((o) => o.setName('channel').setDescription('Kênh đăng (mặc định: kênh cấu hình)').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
        .addRoleOption((o) => o.setName('ping_role').setDescription('Role cần tag')),
    )
    .addSubcommand((s) =>
      s
        .setName('maintenance')
        .setDescription('Đăng thông báo bảo trì Server FiveM RP')
        .addStringOption((o) => o.setName('message').setDescription('Chi tiết bảo trì').setRequired(true))
        .addStringOption((o) => o.setName('eta').setDescription('Thời gian dự kiến mở lại').setRequired(false))
        .addChannelOption((o) => o.setName('channel').setDescription('Kênh đăng').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)),
    )
    .addSubcommand((s) =>
      s
        .setName('submissions')
        .setDescription('Xem các hồ sơ FiveM RP gần nhất')
        .addStringOption((o) =>
          o
            .setName('status')
            .setDescription('Lọc theo trạng thái')
            .addChoices(
              { name: 'PENDING', value: 'PENDING' },
              { name: 'UNDER_REVIEW', value: 'UNDER_REVIEW' },
              { name: 'APPROVED', value: 'APPROVED' },
              { name: 'REJECTED', value: 'REJECTED' },
            ),
        ),
    ),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const sub = interaction.options.getSubcommand();

    if (sub === 'config' || sub === 'panel') {
      if (!isAdminMember(interaction.member as GuildMember | null, settings)) {
        await interaction.reply({ content: '❌ Chỉ Quản trị viên mới có thể cấu hình module FiveM RP.', flags: MessageFlags.Ephemeral });
        return;
      }
    } else if (!isStaffMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Staff/Admin mới có quyền sử dụng lệnh này.', flags: MessageFlags.Ephemeral });
      return;
    }

    if (sub === 'config') {
      const cfg = getFiveMConfig(settings);
      const enabled = interaction.options.getBoolean('enabled');
      const reviewCh = interaction.options.getChannel('review_channel');
      const annCh = interaction.options.getChannel('announcement_channel');
      const wlRole = interaction.options.getRole('whitelist_role');
      const lspdRole = interaction.options.getRole('lspd_role');
      const emsRole = interaction.options.getRole('ems_role');
      const staffRole = interaction.options.getRole('staff_role');
      const apiUrl = interaction.options.getString('api_url');

      if (reviewCh) cfg.reviewChannelId = reviewCh.id;
      if (annCh) cfg.announcementChannelId = annCh.id;
      if (wlRole) cfg.whitelistRoleId = wlRole.id;
      if (lspdRole) cfg.lspdRoleId = lspdRole.id;
      if (emsRole) cfg.emsRoleId = emsRole.id;
      if (staffRole) cfg.staffRoleId = staffRole.id;
      if (apiUrl !== null) cfg.apiUrl = apiUrl || null;

      const updated = await ctx.prisma.botSettings.update({
        where: { guildId: interaction.guildId },
        data: {
          ...(enabled !== null ? { fivemEnabled: enabled } : {}),
          fivemConfigJson: JSON.stringify(cfg),
        },
      });

      const embed = createBrandEmbed(updated, {
        colorType: updated.fivemEnabled ? 'success' : 'warning',
        title: '🎮 CẤU HÌNH FIVEM RP MODULE',
      }).addFields(
        { name: '📌 Trạng thái', value: updated.fivemEnabled ? '🟢 Đang bật' : '🔴 Đang tắt', inline: true },
        { name: '📋 Kênh duyệt đơn', value: cfg.reviewChannelId ? `<#${cfg.reviewChannelId}>` : 'Chưa đặt', inline: true },
        { name: '📢 Kênh thông báo', value: cfg.announcementChannelId ? `<#${cfg.announcementChannelId}>` : 'Chưa đặt', inline: true },
        { name: '🪪 Whitelist Role', value: cfg.whitelistRoleId ? `<@&${cfg.whitelistRoleId}>` : 'Chưa đặt', inline: true },
        { name: '🚓 LSPD / 🚑 EMS', value: `${cfg.lspdRoleId ? `<@&${cfg.lspdRoleId}>` : '—'} / ${cfg.emsRoleId ? `<@&${cfg.emsRoleId}>` : '—'}`, inline: true },
        { name: '🔗 External API Bridge', value: fivemAdapter.isConfigured(cfg.apiUrl) ? '🟢 Đã cấu hình' : '⚪ Chưa kết nối', inline: true },
      );

      await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
      return;
    }

    if (sub === 'panel') {
      if (!settings.fivemEnabled) {
        await interaction.reply({
          content: '⚠️ Module FiveM RP đang tắt. Hãy bật trước bằng `/fivem config enabled:true`.',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const ch = interaction.options.getChannel('channel', true) as TextChannel;
      await deployPersistentPanel(ctx.prisma, ch, 'FIVEM', {});
      await interaction.editReply(`✅ Đã triển khai bảng **FiveM RP Portal** tại <#${ch.id}>!`);
      return;
    }

    if (sub === 'announce' || sub === 'maintenance') {
      const cfg = getFiveMConfig(settings);
      const targetChannel =
        (interaction.options.getChannel('channel') as TextChannel | null) ||
        (cfg.announcementChannelId ? ((await ctx.client.channels.fetch(cfg.announcementChannelId).catch(() => null)) as TextChannel | null) : null);

      if (!targetChannel) {
        await interaction.reply({ content: '❌ Vui lòng chọn kênh đăng hoặc cấu hình `announcement_channel`.', flags: MessageFlags.Ephemeral });
        return;
      }

      if (sub === 'announce') {
        const title = interaction.options.getString('title', true);
        const msg = interaction.options.getString('message', true).replace(/\\n/g, '\n');
        const pingRole = interaction.options.getRole('ping_role');
        await targetChannel.send({
          content: pingRole ? `<@&${pingRole.id}>` : undefined,
          embeds: [createBrandEmbed(settings, { colorType: 'primary', title: `🎮 FIVEM RP – ${title}`, description: msg })],
        });
        await fivemAdapter.dispatchEvent({ event: 'SERVER_ANNOUNCEMENT', guildId: interaction.guildId, payload: { title, message: msg } }, cfg.apiUrl);
        await interaction.reply({ content: `✅ Đã gửi thông báo FiveM RP tới <#${targetChannel.id}>.`, flags: MessageFlags.Ephemeral });
        return;
      }

      const msg = interaction.options.getString('message', true).replace(/\\n/g, '\n');
      const eta = interaction.options.getString('eta') || 'Sẽ thông báo ngay khi mở lại';
      await targetChannel.send({
        embeds: [
          createBrandEmbed(settings, {
            colorType: 'warning',
            title: '🛠️ BẢO TRÌ SERVER FIVEM RP',
            description: msg,
          }).addFields({ name: '⏱️ Dự kiến mở lại', value: eta }),
        ],
      });
      await fivemAdapter.dispatchEvent({ event: 'MAINTENANCE', guildId: interaction.guildId, payload: { message: msg, eta } }, cfg.apiUrl);
      await interaction.reply({ content: `✅ Đã gửi thông báo bảo trì FiveM RP tới <#${targetChannel.id}>.`, flags: MessageFlags.Ephemeral });
      return;
    }

    if (sub === 'submissions') {
      const statusFilter = interaction.options.getString('status');
      const subs = await ctx.prisma.fiveMSubmission.findMany({
        where: { guildId: interaction.guildId, ...(statusFilter ? { status: statusFilter } : {}) },
        orderBy: { createdAt: 'desc' },
        take: 15,
      });
      const lines = subs.map((s) => `• \`${s.submissionCode}\` **[${s.status}]** (${s.type}) — <@${s.applicantId}>`);
      await interaction.reply({
        embeds: [
          createBrandEmbed(settings, {
            title: '📋 DANH SÁCH HỒ SƠ FIVEM RP',
            description: lines.join('\n') || '*Chưa có hồ sơ nào.*',
          }),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }
  },
};

export const fivemCommands: SlashCommand[] = [fivemCommand];
