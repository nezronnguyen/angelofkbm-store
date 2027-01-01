import { ChannelType, GuildMember, MessageFlags, SlashCommandBuilder, TextChannel } from 'discord.js';
import { SlashCommand } from '../../types/discord';
import { getOrCreateSettings } from '../../services/settingsService';
import { isStaffMember } from '../../utils/permissions';
import { isValidHttpUrl, safeJsonParse, slugify } from '../../utils/format';
import { dispatchSystemLog } from '../logging/loggingService';
import { EmbedButtonDef, EmbedFieldDef, renderEmbedTemplate } from './embedBuilderService';

export const embedCreateCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('embed-create')
    .setDescription('Tạo một mẫu Embed tùy chỉnh có thể tái sử dụng')
    .addStringOption((o) => o.setName('name').setDescription('Tên định danh mẫu (vd: rules, welcome-store)').setRequired(true))
    .addStringOption((o) => o.setName('title').setDescription('Tiêu đề Embed').setRequired(true))
    .addStringOption((o) => o.setName('description').setDescription('Nội dung Embed (dùng \\n để xuống dòng)').setRequired(true))
    .addStringOption((o) => o.setName('color').setDescription('Mã màu Hex (vd: #6D28D9)').setRequired(false))
    .addStringOption((o) => o.setName('thumbnail').setDescription('URL ảnh thu nhỏ (Thumbnail)').setRequired(false))
    .addStringOption((o) => o.setName('banner').setDescription('URL ảnh Banner lớn').setRequired(false))
    .addStringOption((o) => o.setName('footer').setDescription('Nội dung Footer').setRequired(false))
    .addStringOption((o) => o.setName('author').setDescription('Tên Author').setRequired(false))
    .addBooleanOption((o) => o.setName('timestamp').setDescription('Hiển thị thời gian? (mặc định: true)').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isStaffMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Staff/Admin mới có thể tạo Embed template.', flags: MessageFlags.Ephemeral });
      return;
    }

    const name = slugify(interaction.options.getString('name', true));
    if (!name) {
      await interaction.reply({ content: '❌ Tên mẫu không hợp lệ.', flags: MessageFlags.Ephemeral });
      return;
    }

    const thumbnail = interaction.options.getString('thumbnail');
    const banner = interaction.options.getString('banner');
    if ((thumbnail && !isValidHttpUrl(thumbnail)) || (banner && !isValidHttpUrl(banner))) {
      await interaction.reply({ content: '❌ URL thumbnail hoặc banner không hợp lệ.', flags: MessageFlags.Ephemeral });
      return;
    }

    const saved = await ctx.prisma.embedTemplate.upsert({
      where: { guildId_name: { guildId: interaction.guildId, name } },
      update: {
        title: interaction.options.getString('title', true),
        description: interaction.options.getString('description', true),
        color: interaction.options.getString('color') || '#6D28D9',
        thumbnailUrl: thumbnail || settings.storeLogoUrl || null,
        bannerUrl: banner || null,
        footerText: interaction.options.getString('footer') || `${settings.storeName} • ${settings.systemName}`,
        authorName: interaction.options.getString('author') || null,
        includeTimestamp: interaction.options.getBoolean('timestamp') ?? true,
      },
      create: {
        guildId: interaction.guildId,
        name,
        title: interaction.options.getString('title', true),
        description: interaction.options.getString('description', true),
        color: interaction.options.getString('color') || '#6D28D9',
        thumbnailUrl: thumbnail || settings.storeLogoUrl || null,
        bannerUrl: banner || null,
        footerText: interaction.options.getString('footer') || `${settings.storeName} • ${settings.systemName}`,
        authorName: interaction.options.getString('author') || null,
        includeTimestamp: interaction.options.getBoolean('timestamp') ?? true,
        createdById: interaction.user.id,
      },
    });

    const preview = renderEmbedTemplate(saved);
    await interaction.reply({
      content: `✅ Đã lưu mẫu Embed \`${saved.name}\`! Dùng \`/embed-edit\` để thêm fields/buttons hoặc \`/embed-send\` để gửi.`,
      ...preview,
      flags: MessageFlags.Ephemeral,
    });
  },
};

export const embedEditCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('embed-edit')
    .setDescription('Chỉnh sửa mẫu Embed, thêm Field hoặc Button liên kết')
    .addStringOption((o) => o.setName('name').setDescription('Tên mẫu Embed').setRequired(true))
    .addStringOption((o) => o.setName('title').setDescription('Tiêu đề mới').setRequired(false))
    .addStringOption((o) => o.setName('description').setDescription('Mô tả mới (\\n xuống dòng)').setRequired(false))
    .addStringOption((o) => o.setName('color').setDescription('Mã màu Hex mới').setRequired(false))
    .addStringOption((o) => o.setName('thumbnail').setDescription('Thumbnail URL mới').setRequired(false))
    .addStringOption((o) => o.setName('banner').setDescription('Banner URL mới').setRequired(false))
    .addStringOption((o) => o.setName('footer').setDescription('Footer mới').setRequired(false))
    .addStringOption((o) => o.setName('author').setDescription('Author mới').setRequired(false))
    .addStringOption((o) => o.setName('add_field_name').setDescription('Thêm trường (Field): Tiêu đề').setRequired(false))
    .addStringOption((o) => o.setName('add_field_value').setDescription('Thêm trường (Field): Nội dung').setRequired(false))
    .addBooleanOption((o) => o.setName('add_field_inline').setDescription('Field nằm cùng hàng (inline)?').setRequired(false))
    .addStringOption((o) => o.setName('add_button_label').setDescription('Thêm nút Link: Nhãn nút').setRequired(false))
    .addStringOption((o) => o.setName('add_button_url').setDescription('Thêm nút Link: URL đích').setRequired(false))
    .addBooleanOption((o) => o.setName('clear_fields').setDescription('Xóa toàn bộ fields cũ?').setRequired(false))
    .addBooleanOption((o) => o.setName('clear_buttons').setDescription('Xóa toàn bộ buttons cũ?').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isStaffMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Staff/Admin mới có thể sửa Embed template.', flags: MessageFlags.Ephemeral });
      return;
    }

    const name = slugify(interaction.options.getString('name', true));
    const existing = await ctx.prisma.embedTemplate.findUnique({
      where: { guildId_name: { guildId: interaction.guildId, name } },
    });
    if (!existing) {
      await interaction.reply({ content: `❌ Không tìm thấy mẫu Embed \`${name}\`.`, flags: MessageFlags.Ephemeral });
      return;
    }

    let fields = interaction.options.getBoolean('clear_fields')
      ? []
      : safeJsonParse<EmbedFieldDef[]>(existing.fieldsJson, []);
    const fn = interaction.options.getString('add_field_name');
    const fv = interaction.options.getString('add_field_value');
    if (fn && fv) {
      fields.push({ name: fn, value: fv.replace(/\\n/g, '\n'), inline: interaction.options.getBoolean('add_field_inline') ?? false });
    }

    let buttons = interaction.options.getBoolean('clear_buttons')
      ? []
      : safeJsonParse<EmbedButtonDef[]>(existing.buttonsJson, []);
    const bl = interaction.options.getString('add_button_label');
    const bu = interaction.options.getString('add_button_url');
    if (bl && bu) {
      if (!isValidHttpUrl(bu)) {
        await interaction.reply({ content: '❌ URL của Button không hợp lệ.', flags: MessageFlags.Ephemeral });
        return;
      }
      buttons.push({ label: bl, url: bu });
    }

    const updated = await ctx.prisma.embedTemplate.update({
      where: { id: existing.id },
      data: {
        ...(interaction.options.getString('title') ? { title: interaction.options.getString('title') } : {}),
        ...(interaction.options.getString('description') ? { description: interaction.options.getString('description') } : {}),
        ...(interaction.options.getString('color') ? { color: interaction.options.getString('color')! } : {}),
        ...(interaction.options.getString('thumbnail') ? { thumbnailUrl: interaction.options.getString('thumbnail') } : {}),
        ...(interaction.options.getString('banner') ? { bannerUrl: interaction.options.getString('banner') } : {}),
        ...(interaction.options.getString('footer') ? { footerText: interaction.options.getString('footer') } : {}),
        ...(interaction.options.getString('author') ? { authorName: interaction.options.getString('author') } : {}),
        fieldsJson: JSON.stringify(fields.slice(0, 25)),
        buttonsJson: JSON.stringify(buttons.slice(0, 5)),
      },
    });

    await interaction.reply({
      content: `✅ Đã cập nhật mẫu Embed \`${updated.name}\`:`,
      ...renderEmbedTemplate(updated),
      flags: MessageFlags.Ephemeral,
    });
  },
};

export const embedPreviewCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('embed-preview')
    .setDescription('Xem trước mẫu Embed đã lưu (hoặc liệt kê tất cả mẫu)')
    .addStringOption((o) => o.setName('name').setDescription('Tên mẫu (bỏ trống để liệt kê danh sách)').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    const rawName = interaction.options.getString('name');
    if (!rawName) {
      const all = await ctx.prisma.embedTemplate.findMany({
        where: { guildId: interaction.guildId },
        orderBy: { updatedAt: 'desc' },
      });
      const list = all.map((t) => `• \`${t.name}\` — **${t.title || '(No title)'}**`).join('\n');
      await interaction.reply({
        content: all.length > 0 ? `📦 **Các mẫu Embed hiện có:**\n${list}` : '📭 Chưa có mẫu Embed nào được tạo.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const name = slugify(rawName);
    const tpl = await ctx.prisma.embedTemplate.findUnique({
      where: { guildId_name: { guildId: interaction.guildId, name } },
    });
    if (!tpl) {
      await interaction.reply({ content: `❌ Không tìm thấy mẫu Embed \`${name}\`.`, flags: MessageFlags.Ephemeral });
      return;
    }

    await interaction.reply({
      content: `👁️ **Xem trước mẫu \`${tpl.name}\`:**`,
      ...renderEmbedTemplate(tpl),
      flags: MessageFlags.Ephemeral,
    });
  },
};

export const embedSendCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('embed-send')
    .setDescription('Gửi mẫu Embed đã lưu vào một kênh chỉ định')
    .addStringOption((o) => o.setName('name').setDescription('Tên mẫu Embed').setRequired(true))
    .addChannelOption((o) => o.setName('channel').setDescription('Kênh đích').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(true))
    .addRoleOption((o) => o.setName('ping_role').setDescription('Role cần tag kèm (tùy chọn)').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isStaffMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Staff/Admin mới có thể gửi Embed.', flags: MessageFlags.Ephemeral });
      return;
    }

    const name = slugify(interaction.options.getString('name', true));
    const tpl = await ctx.prisma.embedTemplate.findUnique({
      where: { guildId_name: { guildId: interaction.guildId, name } },
    });
    if (!tpl) {
      await interaction.reply({ content: `❌ Không tìm thấy mẫu Embed \`${name}\`.`, flags: MessageFlags.Ephemeral });
      return;
    }

    const channel = interaction.options.getChannel('channel', true) as TextChannel;
    const pingRole = interaction.options.getRole('ping_role');
    const rendered = renderEmbedTemplate(tpl);

    await channel.send({
      content: pingRole ? `<@&${pingRole.id}>` : undefined,
      ...rendered,
    });

    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      category: 'ADMIN_ACTION_LOG',
      action: 'EMBED_SENT',
      actorId: interaction.user.id,
      channelId: channel.id,
      description: `Đã gửi mẫu Embed \`${tpl.name}\` vào kênh <#${channel.id}>.`,
    });

    await interaction.reply({ content: `✅ Đã gửi mẫu Embed \`${tpl.name}\` vào <#${channel.id}>!`, flags: MessageFlags.Ephemeral });
  },
};

export const embedBuilderCommands: SlashCommand[] = [
  embedCreateCommand,
  embedEditCommand,
  embedPreviewCommand,
  embedSendCommand,
];
