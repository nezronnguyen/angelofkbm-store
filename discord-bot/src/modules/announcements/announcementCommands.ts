import { ChannelType, GuildMember, MessageFlags, SlashCommandBuilder, TextChannel } from 'discord.js';
import { SlashCommand } from '../../types/discord';
import { getOrCreateSettings } from '../../services/settingsService';
import { isAdminMember, isStaffMember } from '../../utils/permissions';
import { asMessagePayload, buildStudioCard } from '../../utils/componentsV2';
import { isValidHttpUrl } from '../../utils/format';
import { dispatchSystemLog } from '../logging/loggingService';

export const announceCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('announce')
    .setDescription('Gửi thông báo chính thức mang thương hiệu AngelOfBKM Store')
    .addChannelOption((o) => o.setName('channel').setDescription('Kênh đăng thông báo').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(true))
    .addStringOption((o) =>
      o
        .setName('category')
        .setDescription('Loại thông báo')
        .setRequired(true)
        .addChoices(
          { name: '📢 Store Announcement | Thông báo chung', value: 'STORE' },
          { name: '🆕 New Product Release | Ra mắt sản phẩm mới', value: 'NEW_PRODUCT' },
          { name: '🎁 Promotion | Khuyến mãi / Ưu đãi', value: 'PROMOTION' },
          { name: '🔄 Product Update | Cập nhật sản phẩm', value: 'UPDATE' },
        ),
    )
    .addStringOption((o) => o.setName('title').setDescription('Tiêu đề thông báo').setRequired(true))
    .addStringOption((o) => o.setName('message').setDescription('Nội dung (dùng \\n để xuống dòng)').setRequired(true))
    .addRoleOption((o) => o.setName('ping_role').setDescription('Role cần tag (tùy chọn)').setRequired(false))
    .addStringOption((o) => o.setName('banner').setDescription('URL ảnh banner (tùy chọn)').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isStaffMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Staff/Admin mới có thể gửi thông báo.', flags: MessageFlags.Ephemeral });
      return;
    }

    const channel = interaction.options.getChannel('channel', true) as TextChannel;
    const category = interaction.options.getString('category', true);
    const title = interaction.options.getString('title', true);
    const rawMsg = interaction.options.getString('message', true).replace(/\\n/g, '\n');
    const pingRole = interaction.options.getRole('ping_role');
    const banner = interaction.options.getString('banner');

    if (banner && !isValidHttpUrl(banner)) {
      await interaction.reply({ content: '❌ URL banner không hợp lệ.', flags: MessageFlags.Ephemeral });
      return;
    }

    const prefixMap: Record<string, { emoji: string; color: 'primary' | 'success' | 'warning' }> = {
      STORE: { emoji: '📢', color: 'primary' },
      NEW_PRODUCT: { emoji: '🆕', color: 'success' },
      PROMOTION: { emoji: '🎁', color: 'warning' },
      UPDATE: { emoji: '🔄', color: 'primary' },
    };
    const meta = prefixMap[category] || prefixMap.STORE;

    const card = await buildStudioCard({
      settings,
      topText: pingRole ? `<@&${pingRole.id}>` : undefined,
      title: `${meta.emoji} ${title}`,
      description: rawMsg,
      bannerType: banner ? 'none' : 'store',
      customImageUrl: banner,
      footer: `${settings.storeName} • Announced by ${interaction.user.username}`,
    });

    await channel.send(asMessagePayload(card));

    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      category: 'ADMIN_ACTION_LOG',
      action: 'ANNOUNCEMENT_SENT',
      actorId: interaction.user.id,
      channelId: channel.id,
      description: `Đã đăng thông báo **${title}** (${category}) tại <#${channel.id}>.`,
    });

    await interaction.reply({ content: `✅ Đã đăng thông báo tại <#${channel.id}>!`, flags: MessageFlags.Ephemeral });
  },
};

export const eventCreateCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('event-create')
    .setDescription('Tạo và công bố sự kiện mới của AngelOfBKM Store')
    .addChannelOption((o) => o.setName('channel').setDescription('Kênh đăng sự kiện').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(true))
    .addStringOption((o) => o.setName('title').setDescription('Tên sự kiện').setRequired(true))
    .addStringOption((o) => o.setName('description').setDescription('Nội dung & thể lệ sự kiện (\\n xuống dòng)').setRequired(true))
    .addStringOption((o) => o.setName('schedule').setDescription('Thời gian diễn ra (vd: 20:00 31/12/2026 GMT+7)').setRequired(true))
    .addStringOption((o) => o.setName('rewards').setDescription('Phần thưởng sự kiện').setRequired(false))
    .addRoleOption((o) => o.setName('ping_role').setDescription('Role cần tag').setRequired(false))
    .addStringOption((o) => o.setName('banner').setDescription('URL ảnh banner').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isAdminMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Quản trị viên mới có thể tạo sự kiện.', flags: MessageFlags.Ephemeral });
      return;
    }

    const channel = interaction.options.getChannel('channel', true) as TextChannel;
    const title = interaction.options.getString('title', true);
    const desc = interaction.options.getString('description', true).replace(/\\n/g, '\n');
    const schedule = interaction.options.getString('schedule', true);
    const rewards = interaction.options.getString('rewards') || 'Đang cập nhật';
    const pingRole = interaction.options.getRole('ping_role');
    const banner = interaction.options.getString('banner');

    const card = await buildStudioCard({
      settings,
      topText: pingRole ? `<@&${pingRole.id}>` : undefined,
      title: `🎉 SỰ KIỆN – ${title}`,
      description: desc,
      fields: [
        { label: '🗓️ **Thời gian**', value: schedule },
        { label: '🏆 **Phần thưởng**', value: rewards },
        { label: '👤 **Tổ chức bởi**', value: `<@${interaction.user.id}>` },
      ],
      bannerType: banner ? 'none' : 'store',
      customImageUrl: banner && isValidHttpUrl(banner) ? banner : null,
    });

    await channel.send(asMessagePayload(card));

    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      category: 'ADMIN_ACTION_LOG',
      action: 'EVENT_CREATED',
      actorId: interaction.user.id,
      channelId: channel.id,
      description: `Đã công bố sự kiện **${title}** tại <#${channel.id}>.`,
    });

    await interaction.reply({ content: `✅ Đã đăng sự kiện **${title}** tại <#${channel.id}>!`, flags: MessageFlags.Ephemeral });
  },
};

export const maintenanceCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('maintenance')
    .setDescription('Đăng thông báo bảo trì hoặc gián đoạn dịch vụ')
    .addChannelOption((o) => o.setName('channel').setDescription('Kênh đăng thông báo').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(true))
    .addStringOption((o) =>
      o
        .setName('status')
        .setDescription('Trạng thái bảo trì')
        .setRequired(true)
        .addChoices(
          { name: '🛠️ Scheduled Maintenance | Bảo trì định kỳ', value: 'SCHEDULED' },
          { name: '🚨 Service Interruption | Gián đoạn sự cố', value: 'INTERRUPTION' },
          { name: '✅ Resolved | Đã hoạt động bình thường', value: 'RESOLVED' },
        ),
    )
    .addStringOption((o) => o.setName('services').setDescription('Dịch vụ bị ảnh hưởng (vd: Payment Webhook, FiveM Server)').setRequired(true))
    .addStringOption((o) => o.setName('details').setDescription('Chi tiết thông báo (\\n xuống dòng)').setRequired(true))
    .addStringOption((o) => o.setName('eta').setDescription('Thời gian dự kiến hoàn tất (vd: 30 phút)').setRequired(false))
    .addRoleOption((o) => o.setName('ping_role').setDescription('Role cần tag').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isAdminMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Quản trị viên mới có thể đăng thông báo bảo trì.', flags: MessageFlags.Ephemeral });
      return;
    }

    const channel = interaction.options.getChannel('channel', true) as TextChannel;
    const status = interaction.options.getString('status', true);
    const services = interaction.options.getString('services', true);
    const details = interaction.options.getString('details', true).replace(/\\n/g, '\n');
    const eta = interaction.options.getString('eta') || 'Sẽ thông báo ngay khi hoàn tất';
    const pingRole = interaction.options.getRole('ping_role');

    const meta =
      status === 'RESOLVED'
        ? { title: '✅ HỆ THỐNG ĐÃ HOẠT ĐỘNG TRỞ LẠI', color: 'success' as const, badge: '🟢 OPERATIONAL' }
        : status === 'INTERRUPTION'
          ? { title: '🚨 THÔNG BÁO GIÁN ĐOẠN DỊCH VỤ', color: 'danger' as const, badge: '🔴 DISRUPTED' }
          : { title: '🛠️ THÔNG BÁO BẢO TRÌ HỆ THỐNG', color: 'warning' as const, badge: '🟡 MAINTENANCE' };

    const card = await buildStudioCard({
      settings,
      topText: pingRole ? `<@&${pingRole.id}>` : undefined,
      title: `${meta.title} – ${settings.storeName.toUpperCase()}`,
      subtitle: `> ${meta.badge}`,
      description: details,
      fields: [
        { label: '🧩 **Dịch vụ ảnh hưởng**', value: services },
        { label: '⏱️ **Dự kiến (ETA)**', value: eta },
      ],
    });

    await channel.send(asMessagePayload(card));

    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      category: 'ADMIN_ACTION_LOG',
      action: 'MAINTENANCE_NOTICE',
      actorId: interaction.user.id,
      channelId: channel.id,
      description: `Đã đăng thông báo bảo trì (${status}) cho **${services}** tại <#${channel.id}>.`,
    });

    await interaction.reply({ content: `✅ Đã gửi thông báo bảo trì tới <#${channel.id}>!`, flags: MessageFlags.Ephemeral });
  },
};

export const updateNoticeCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('update-notice')
    .setDescription('Đăng thông báo cập nhật sản phẩm / phiên bản mới')
    .addChannelOption((o) => o.setName('channel').setDescription('Kênh đăng cập nhật').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(true))
    .addStringOption((o) => o.setName('product').setDescription('Tên sản phẩm hoặc hệ thống').setRequired(true))
    .addStringOption((o) => o.setName('version').setDescription('Phiên bản (vd: v2.4.0)').setRequired(true))
    .addStringOption((o) => o.setName('changelog').setDescription('Nội dung thay đổi (\\n xuống dòng)').setRequired(true))
    .addRoleOption((o) => o.setName('ping_role').setDescription('Role cần tag').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isStaffMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Staff/Admin mới có thể đăng thông báo cập nhật.', flags: MessageFlags.Ephemeral });
      return;
    }

    const channel = interaction.options.getChannel('channel', true) as TextChannel;
    const product = interaction.options.getString('product', true);
    const version = interaction.options.getString('version', true);
    const changelog = interaction.options.getString('changelog', true).replace(/\\n/g, '\n');
    const pingRole = interaction.options.getRole('ping_role');

    const card = await buildStudioCard({
      settings,
      topText: pingRole ? `<@&${pingRole.id}>` : undefined,
      title: `🚀 UPDATE NOTICE – ${product} (${version})`,
      description: `**Changelog / Nội dung cập nhật:**\n\n${changelog}`,
      fields: [
        { label: '📦 **Sản phẩm**', value: product },
        { label: '🏷️ **Phiên bản**', value: `\`${version}\`` },
        { label: '👨‍💻 **Phát hành bởi**', value: `<@${interaction.user.id}>` },
      ],
    });

    await channel.send(asMessagePayload(card));

    await interaction.reply({ content: `✅ Đã đăng thông báo cập nhật **${product} ${version}** tại <#${channel.id}>!`, flags: MessageFlags.Ephemeral });
  },
};

export const announcementCommands: SlashCommand[] = [
  announceCommand,
  eventCreateCommand,
  maintenanceCommand,
  updateNoticeCommand,
];
