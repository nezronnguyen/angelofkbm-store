import { ActivityType, ChannelType, GuildMember, MessageFlags, PresenceStatusData, SlashCommandBuilder, TextChannel } from 'discord.js';
import { SlashCommand } from '../../types/discord';
import { DEFAULT_PRODUCT_CATEGORIES, LOG_CATEGORIES, LogCategoryKey, ORDER_STATUS, TICKET_STATUS } from '../../config/constants';
import { env } from '../../config/env';
import {
  getStorefrontRoomMap,
  setStorefrontRoom,
  STOREFRONT_LOG_PREFIX,
} from '../products/storefrontService';
import { createDatabaseBackup } from '../../database/backup';
import {
  ensureGuildDefaults,
  getAntiRaidConfig,
  getAntiSpamConfig,
  getOrCreateSettings,
  getTicketCategories,
} from '../../services/settingsService';
import { deployPersistentPanel } from '../../services/panelService';
import { createBrandEmbed, getEmbedColors } from '../../utils/brand';
import { asEditReplyPayload, buildStudioCard } from '../../utils/componentsV2';
import { formatVND, isValidHttpUrl, maskSecret } from '../../utils/format';
import { getRoleIds, isAdminMember } from '../../utils/permissions';
import { formatDuration, getCurrentYearMonthVN, getMonthBoundsVN } from '../../utils/time';
import { dispatchSystemLog, setLogCategoryConfig } from '../logging/loggingService';

const logCategoryChoices = (Object.keys(LOG_CATEGORIES) as LogCategoryKey[]).map((key) => ({
  name: LOG_CATEGORIES[key].label,
  value: key,
}));

const ticketCategoryChoices = [
  { name: '🛒 Mua hàng | Purchase', value: 'purchase' },
  { name: '🛠️ Hỗ trợ Kỹ Thuật | Technical Support', value: 'technical' },
  { name: '💸 Refund | Hoàn tiền', value: 'refund' },
];

export const setupCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('setup')
    .setDescription('Khởi tạo nhanh hệ thống AngelOfBKM Store & triển khai các Panel cố định (Admin)')
    .addSubcommand((s) => s.setName('init').setDescription('Khởi tạo toàn bộ dữ liệu mặc định (Danh mục Ticket, Sản phẩm, Tuyển dụng, Logs)'))
    .addSubcommand((s) =>
      s
        .setName('ticket-panel')
        .setDescription('Triển khai Permanent Ticket Support Center Panel')
        .addChannelOption((o) => o.setName('channel').setDescription('Kênh đặt bảng Ticket').addChannelTypes(ChannelType.GuildText).setRequired(true)),
    )
    .addSubcommand((s) =>
      s
        .setName('feedback-panel')
        .setDescription('Triển khai Permanent Feedback Panel')
        .addChannelOption((o) => o.setName('channel').setDescription('Kênh đặt bảng Feedback').addChannelTypes(ChannelType.GuildText).setRequired(true)),
    )
    .addSubcommand((s) =>
      s
        .setName('recruitment-panel')
        .setDescription('Triển khai Permanent Recruitment Panel')
        .addChannelOption((o) => o.setName('channel').setDescription('Kênh đặt bảng Tuyển dụng').addChannelTypes(ChannelType.GuildText).setRequired(true)),
    )
    .addSubcommand((s) =>
      s
        .setName('ticket-category')
        .setDescription('Cấu hình Discord Category, Staff Role và kênh thông báo cho từng loại Ticket')
        .addStringOption((o) => o.setName('type').setDescription('Loại Ticket').setRequired(true).addChoices(...ticketCategoryChoices))
        .addChannelOption((o) => o.setName('discord_category').setDescription('Discord Category chứa kênh ticket').addChannelTypes(ChannelType.GuildCategory))
        .addRoleOption((o) => o.setName('staff_role').setDescription('Role nhân viên phụ trách loại ticket này'))
        .addChannelOption((o) => o.setName('notify_channel').setDescription('Kênh nhận thông báo khi có ticket mới').addChannelTypes(ChannelType.GuildText))
        .addStringOption((o) => o.setName('naming_format').setDescription('Định dạng tên kênh (vd: purchase-{seq})'))
        .addBooleanOption((o) => o.setName('ping_staff').setDescription('Tag Staff Role khi tạo ticket?'))
        .addBooleanOption((o) => o.setName('enabled').setDescription('Bật/tắt danh mục này?')),
    ),
  async execute(interaction, ctx) {
    if (!interaction.guild || !interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isAdminMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Quản trị viên mới có thể dùng `/setup`.', flags: MessageFlags.Ephemeral });
      return;
    }

    const sub = interaction.options.getSubcommand();
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    if (sub === 'init') {
      await ensureGuildDefaults(ctx.prisma, interaction.guildId);
      const cats = await getTicketCategories(ctx.prisma, interaction.guildId, false);
      const prodCats = await ctx.prisma.productCategory.count();
      await interaction.editReply(
        `✅ Đã khởi tạo đầy đủ cấu hình mặc định cho **${settings.storeName}**!\n` +
          `• Danh mục Ticket: **${cats.length}**\n` +
          `• Danh mục Sản phẩm: **${prodCats}**\n` +
          `• Các kênh Log (18 danh mục): Đã sẵn sàng cấu hình qua \`/config logs\`.\n\n` +
          `Tiếp theo, hãy dùng \`/setup ticket-panel\`, \`/setup feedback-panel\`, \`/setup recruitment-panel\` và \`/config payment\`.`,
      );
      return;
    }

    if (sub === 'ticket-panel') {
      const ch = interaction.options.getChannel('channel', true) as TextChannel;
      await deployPersistentPanel(ctx.prisma, ch, 'TICKET', {});
      await interaction.editReply(`✅ Đã triển khai **Permanent Ticket Panel** tại <#${ch.id}>! Panel sẽ tự động khôi phục nếu bị xóa hoặc khi bot khởi động lại.`);
      return;
    }

    if (sub === 'feedback-panel') {
      const ch = interaction.options.getChannel('channel', true) as TextChannel;
      await deployPersistentPanel(ctx.prisma, ch, 'FEEDBACK', {});
      await interaction.editReply(`✅ Đã triển khai **Permanent Feedback Panel** tại <#${ch.id}>!`);
      return;
    }

    if (sub === 'recruitment-panel') {
      const ch = interaction.options.getChannel('channel', true) as TextChannel;
      await deployPersistentPanel(ctx.prisma, ch, 'RECRUITMENT', {});
      await interaction.editReply(`✅ Đã triển khai **Permanent Recruitment Panel** tại <#${ch.id}>!`);
      return;
    }

    if (sub === 'ticket-category') {
      await ensureGuildDefaults(ctx.prisma, interaction.guildId);
      const key = interaction.options.getString('type', true);
      const discCat = interaction.options.getChannel('discord_category');
      const staffRole = interaction.options.getRole('staff_role');
      const notifyCh = interaction.options.getChannel('notify_channel');
      const namingFormat = interaction.options.getString('naming_format');
      const pingStaff = interaction.options.getBoolean('ping_staff');
      const enabled = interaction.options.getBoolean('enabled');

      const updated = await ctx.prisma.ticketCategoryConfig.update({
        where: { guildId_key: { guildId: interaction.guildId, key } },
        data: {
          ...(discCat ? { discordCategoryId: discCat.id } : {}),
          ...(staffRole ? { staffRoleId: staffRole.id } : {}),
          ...(notifyCh ? { notifyChannelId: notifyCh.id } : {}),
          ...(namingFormat ? { namingFormat } : {}),
          ...(pingStaff !== null ? { pingStaff } : {}),
          ...(enabled !== null ? { enabled } : {}),
        },
      });

      await interaction.editReply(
        `✅ Đã cập nhật cấu hình Ticket Category **${updated.emoji} ${updated.label}**:\n` +
          `• Discord Category: ${updated.discordCategoryId ? `<#${updated.discordCategoryId}>` : 'Chưa đặt'}\n` +
          `• Staff Role: ${updated.staffRoleId ? `<@&${updated.staffRoleId}>` : 'Mặc định'}\n` +
          `• Format tên kênh: \`${updated.namingFormat}\`\n` +
          `• Kênh thông báo: ${updated.notifyChannelId ? `<#${updated.notifyChannelId}>` : 'Không'}\n` +
          `• Trạng thái: ${updated.enabled ? '🟢 Bật' : '🔴 Tắt'}`,
      );
    }
  },
};

export const configCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('config')
    .setDescription('Cấu hình toàn diện hệ thống AngelOfBKM Store không cần sửa mã nguồn (Admin)')
    .addSubcommand((s) => s.setName('view').setDescription('Xem tổng quan cấu hình hiện tại (bảo mật thông tin nhạy cảm)'))
    .addSubcommand((s) =>
      s
        .setName('branding')
        .setDescription('Tùy chỉnh thương hiệu, logo, banner và màu Embed')
        .addStringOption((o) => o.setName('store_name').setDescription('Tên Store'))
        .addStringOption((o) => o.setName('logo_url').setDescription('URL Logo Store'))
        .addStringOption((o) => o.setName('store_banner').setDescription('URL Store Banner'))
        .addStringOption((o) => o.setName('ticket_banner').setDescription('URL Ticket Banner'))
        .addStringOption((o) => o.setName('invoice_banner').setDescription('URL Invoice Banner'))
        .addStringOption((o) => o.setName('feedback_banner').setDescription('URL Feedback Banner'))
        .addStringOption((o) => o.setName('primary_color').setDescription('Màu chính Hex (vd: #6D28D9)'))
        .addStringOption((o) => o.setName('invoice_color').setDescription('Màu Invoice Hex (vd: #10B981)'))
        .addStringOption((o) => o.setName('ticket_color').setDescription('Màu Ticket Hex (vd: #7C3AED)')),
    )
    .addSubcommand((s) =>
      s
        .setName('roles')
        .setDescription('Cấu hình nhóm Role quản trị (Admin / Staff / Recruitment)')
        .addStringOption((o) =>
          o
            .setName('group')
            .setDescription('Nhóm quyền')
            .setRequired(true)
            .addChoices(
              { name: 'Admin Roles', value: 'admin' },
              { name: 'Staff Roles', value: 'staff' },
              { name: 'Recruitment Reviewer Roles', value: 'recruitment' },
            ),
        )
        .addStringOption((o) =>
          o
            .setName('action')
            .setDescription('Thêm hoặc gỡ')
            .setRequired(true)
            .addChoices({ name: 'Add', value: 'add' }, { name: 'Remove', value: 'remove' }),
        )
        .addRoleOption((o) => o.setName('role').setDescription('Discord Role').setRequired(true)),
    )
    .addSubcommand((s) =>
      s
        .setName('channels')
        .setDescription('Cấu hình các kênh hệ thống chính (Danh mục ẩn Ticket, Ticket Log, Hóa Đơn, Feedback)')
        .addChannelOption((o) =>
          o
            .setName('ticket_category')
            .setDescription('Danh mục ẩn (Category) tạo sẵn để gom toàn bộ Ticket mới vào lưu')
            .addChannelTypes(ChannelType.GuildCategory),
        )
        .addChannelOption((o) => o.setName('ticket_log').setDescription('Kênh nhận Log Mở / Đóng / Xóa Ticket & Transcript').addChannelTypes(ChannelType.GuildText))
        .addChannelOption((o) => o.setName('invoice_channel').setDescription('Kênh công khai thông báo Hóa Đơn Hoàn Tất khi gõ .done').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
        .addChannelOption((o) => o.setName('feedback_channel').setDescription('Kênh đăng Feedback khách hàng').addChannelTypes(ChannelType.GuildText))
        .addChannelOption((o) => o.setName('recruitment_review').setDescription('Kênh riêng tư duyệt đơn Tuyển dụng').addChannelTypes(ChannelType.GuildText)),
    )
    .addSubcommand((s) =>
      s
        .setName('storefront')
        .setDescription('Gắn ID Room (Text/Forum) cho 7 mặt hàng Gian Hàng để hiện sản phẩm trong Ticket & đồng bộ Website')
        .addChannelOption((o) =>
          o
            .setName('launcher')
            .setDescription('Room 📁 | LAUNCHER')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildForum, ChannelType.GuildAnnouncement),
        )
        .addChannelOption((o) =>
          o
            .setName('script_other')
            .setDescription('Room 📁 | SCRIPT-OTHER')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildForum, ChannelType.GuildAnnouncement),
        )
        .addChannelOption((o) =>
          o
            .setName('maps_other')
            .setDescription('Room 📁 | MAPS-OTHER')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildForum, ChannelType.GuildAnnouncement),
        )
        .addChannelOption((o) =>
          o
            .setName('ui_launcher_other')
            .setDescription('Room 📁 | UI-LAUNCHER-OTHER')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildForum, ChannelType.GuildAnnouncement),
        )
        .addChannelOption((o) =>
          o
            .setName('minecraft_modpack')
            .setDescription('Room 📁 | MINECRAFT-MODPACK')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildForum, ChannelType.GuildAnnouncement),
        )
        .addChannelOption((o) =>
          o
            .setName('cay_thue')
            .setDescription('Room 🎮 | CÀY-THUÊ')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildForum, ChannelType.GuildAnnouncement),
        )
        .addChannelOption((o) =>
          o
            .setName('discord_bot')
            .setDescription('Room 🤖 | DISCORD-BOT')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildForum, ChannelType.GuildAnnouncement),
        ),
    )
    .addSubcommand((s) =>
      s
        .setName('logs')
        .setDescription('Bật/tắt và chọn kênh cho từng danh mục System Logging (18 danh mục)')
        .addStringOption((o) => o.setName('category').setDescription('Danh mục Log').setRequired(true).addChoices(...logCategoryChoices))
        .addBooleanOption((o) => o.setName('enabled').setDescription('Bật hay tắt danh mục log này?').setRequired(true))
        .addChannelOption((o) => o.setName('channel').setDescription('Kênh nhận Log').addChannelTypes(ChannelType.GuildText)),
    )
    .addSubcommand((s) =>
      s
        .setName('payment')
        .setDescription('Cấu hình tài khoản ngân hàng & phương thức tạo VietQR')
        .addStringOption((o) => o.setName('bank_name').setDescription('Tên ngân hàng (vd: MB Bank, Vietcombank)'))
        .addStringOption((o) => o.setName('bank_bin').setDescription('Mã BIN NAPAS 6 số (vd: 970422 cho MB Bank)'))
        .addStringOption((o) => o.setName('account_number').setDescription('Số tài khoản ngân hàng'))
        .addStringOption((o) => o.setName('account_holder').setDescription('Tên chủ tài khoản (KHÔNG DẤU)'))
        .addStringOption((o) =>
          o
            .setName('provider')
            .setDescription('Cổng xác minh thanh toán')
            .addChoices({ name: 'SePay', value: 'SEPAY' }, { name: 'Casso', value: 'CASSO' }, { name: 'Custom Webhook', value: 'CUSTOM' }),
        )
        .addStringOption((o) =>
          o
            .setName('qr_mode')
            .setDescription('Chế độ sinh mã QR')
            .addChoices(
              { name: 'EMV Local PNG (Tạo QR chuẩn VietQR trực tiếp)', value: 'EMV_LOCAL' },
              { name: 'VietQR Image URL (img.vietqr.io)', value: 'VIETQR_URL' },
            ),
        ),
    )
    .addSubcommand((s) =>
      s
        .setName('antispam')
        .setDescription('Cấu hình ngưỡng bảo vệ Anti-Spam')
        .addBooleanOption((o) => o.setName('enabled').setDescription('Bật/tắt Anti-Spam'))
        .addIntegerOption((o) => o.setName('max_messages').setDescription('Số tin tối đa trong khung thời gian').setMinValue(3).setMaxValue(30))
        .addIntegerOption((o) => o.setName('window_seconds').setDescription('Khung thời gian (giây)').setMinValue(2).setMaxValue(60))
        .addIntegerOption((o) => o.setName('max_duplicates').setDescription('Số tin trùng lặp tối đa').setMinValue(2).setMaxValue(15))
        .addIntegerOption((o) => o.setName('max_mentions').setDescription('Số lượng mention tối đa / tin').setMinValue(2).setMaxValue(20))
        .addIntegerOption((o) => o.setName('max_links').setDescription('Số link tối đa trong khung thời gian').setMinValue(2).setMaxValue(15))
        .addIntegerOption((o) => o.setName('timeout_minutes').setDescription('Thời gian timeout khi vi phạm (phút)').setMinValue(1).setMaxValue(1440)),
    )
    .addSubcommand((s) =>
      s
        .setName('antiraid')
        .setDescription('Cấu hình ngưỡng bảo vệ Anti-Raid')
        .addBooleanOption((o) => o.setName('enabled').setDescription('Bật/tắt Anti-Raid'))
        .addIntegerOption((o) => o.setName('join_threshold').setDescription('Số người vào để kích hoạt cảnh báo Raid').setMinValue(3).setMaxValue(100))
        .addIntegerOption((o) => o.setName('join_window_seconds').setDescription('Khung thời gian kiểm tra join (giây)').setMinValue(5).setMaxValue(120))
        .addIntegerOption((o) => o.setName('min_account_age_hours').setDescription('Tuổi tài khoản tối thiểu (giờ)').setMinValue(1).setMaxValue(720))
        .addRoleOption((o) => o.setName('quarantine_role').setDescription('Role cách ly/xác minh cho tài khoản mới nghi vấn'))
        .addBooleanOption((o) => o.setName('auto_lockdown').setDescription('Tự động kích hoạt Emergency Lockdown khi có Mass Join?')),
    )
    .addSubcommand((s) =>
      s
        .setName('presence')
        .setDescription('Đổi trạng thái hoạt động (Playing / Watching / Listening) của bot trực tiếp')
        .addStringOption((o) => o.setName('text').setDescription('Nội dung hiển thị (vd: ANGELOFBKM STORE | SERVICES)').setRequired(true).setMaxLength(128))
        .addStringOption((o) =>
          o
            .setName('type')
            .setDescription('Kiểu trạng thái (mặc định: Đang chơi / Playing)')
            .addChoices(
              { name: '🎮 Đang chơi (Playing)', value: 'PLAYING' },
              { name: '👀 Đang xem (Watching)', value: 'WATCHING' },
              { name: '🎧 Đang nghe (Listening)', value: 'LISTENING' },
              { name: '🏆 Đang thi đấu (Competing)', value: 'COMPETING' },
            ),
        )
        .addStringOption((o) =>
          o
            .setName('status')
            .setDescription('Trạng thái online')
            .addChoices(
              { name: '🟢 Online', value: 'online' },
              { name: '🟡 Idle', value: 'idle' },
              { name: '🔴 Do Not Disturb', value: 'dnd' },
            ),
        ),
    )
    .addSubcommand((s) => s.setName('backup').setDescription('Thực hiện sao lưu cơ sở dữ liệu ngay lập tức')),
  async execute(interaction, ctx) {
    if (!interaction.guild || !interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isAdminMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Quản trị viên mới có quyền truy cập `/config`.', flags: MessageFlags.Ephemeral });
      return;
    }

    const sub = interaction.options.getSubcommand();
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    if (sub === 'view') {
      const enabledLogs = await ctx.prisma.logConfig.findMany({
        where: {
          guildId: interaction.guildId,
          enabled: true,
          NOT: { category: { startsWith: STOREFRONT_LOG_PREFIX } },
        },
      });
      const roomMap = await getStorefrontRoomMap(ctx.prisma, interaction.guildId);
      const storefrontSummary = DEFAULT_PRODUCT_CATEGORIES.map((c) =>
        roomMap[c.slug] ? `${c.emoji} ${c.name}: <#${roomMap[c.slug]}>` : `${c.emoji} ${c.name}: *Chưa gắn*`,
      ).join(' • ');
      const ticketCats = await ctx.prisma.ticketCategoryConfig.findMany({
        where: { guildId: interaction.guildId, enabled: true },
        orderBy: { sortOrder: 'asc' },
      });
      const defaultTicketCatId =
        ticketCats.find((c) => c.discordCategoryId)?.discordCategoryId ||
        (process.env.TICKET_CATEGORY_ID || env.TICKET_CATEGORY_ID || '').trim() ||
        null;
      const ticketLogTarget =
        settings.ticketLogChannelId ||
        (process.env.TICKET_LOG_CHANNEL_ID || env.TICKET_LOG_CHANNEL_ID || '').trim() ||
        null;
      const card = await buildStudioCard({
        settings,
        title: `⚙️ CẤU HÌNH HỆ THỐNG – ${settings.storeName.toUpperCase()}`,
        description: '*Tất cả API Key & Webhook Secret được bảo vệ và ẩn tự động.*',
        fields: [
          {
            label: '🎨 **Thương hiệu**',
            value: `Store: **${settings.storeName}** • Logo: ${settings.storeLogoUrl ? '✅' : '⚪'} • Banners: Store(${settings.storeBannerUrl ? '✅' : '—'}) Ticket(${settings.ticketBannerUrl ? '✅' : '—'}) Invoice(${settings.invoiceBannerUrl ? '✅' : '—'})`,
          },
          {
            label: '💳 **Thanh toán & Ngân hàng**',
            value: `**${settings.bankName}** (BIN \`${settings.bankBin}\`) • STK: \`${settings.bankAccountNumber || 'Chưa cấu hình'}\` — ${settings.bankAccountHolder} | Provider: **${settings.paymentProvider}** | Secret: \`${maskSecret(env.PAYMENT_WEBHOOK_SECRET)}\``,
          },
          {
            label: '🎫 **Lưu trữ & Log Ticket**',
            value: `Danh mục ẩn lưu Ticket: ${defaultTicketCatId ? `<#${defaultTicketCatId}> (\`${defaultTicketCatId}\`)` : 'Chưa đặt'} • Ticket Log: ${ticketLogTarget ? (ticketLogTarget.startsWith('http') ? '✅ Webhook URL' : `<#${ticketLogTarget}>`) : 'Chưa đặt'}`,
          },
          {
            label: '🛒 **Gian Hàng Rooms (7 mặt hàng)**',
            value: storefrontSummary,
          },
          {
            label: '📢 **Kênh chính**',
            value: `Feedback: ${settings.feedbackChannelId ? `<#${settings.feedbackChannelId}>` : 'Chưa đặt'} • Recruitment: ${settings.recruitmentReviewChannelId ? `<#${settings.recruitmentReviewChannelId}>` : 'Chưa đặt'}`,
          },
          {
            label: '🎭 **Roles phân quyền**',
            value: `Admins: ${getRoleIds(settings.adminRoleIdsJson).map((r) => `<@&${r}>`).join(', ') || 'Discord Admin'} • Staff: ${getRoleIds(settings.staffRoleIdsJson).map((r) => `<@&${r}>`).join(', ') || 'Chưa đặt'} • Customer: ${settings.customerRoleId ? `<@&${settings.customerRoleId}>` : 'Chưa đặt'}`,
          },
          { label: '📜 **System Logs**', value: `${enabledLogs.length}/18 danh mục đang bật` },
          { label: '🎮 **FiveM RP Module**', value: settings.fivemEnabled ? '🟢 Đang bật' : '🔴 Đang tắt' },
        ],
      });
      await interaction.editReply(asEditReplyPayload(card));
      return;
    }

    if (sub === 'branding') {
      const urls = ['logo_url', 'store_banner', 'ticket_banner', 'invoice_banner', 'feedback_banner']
        .map((k) => interaction.options.getString(k))
        .filter(Boolean);
      for (const u of urls) {
        if (!isValidHttpUrl(u)) {
          await interaction.editReply(`❌ URL không hợp lệ: \`${u}\``);
          return;
        }
      }

      const colors = getEmbedColors(settings);
      const pc = interaction.options.getString('primary_color');
      const ic = interaction.options.getString('invoice_color');
      const tc = interaction.options.getString('ticket_color');
      if (pc) colors.primary = pc;
      if (ic) colors.invoice = ic;
      if (tc) colors.ticket = tc;

      await ctx.prisma.botSettings.update({
        where: { guildId: interaction.guildId },
        data: {
          ...(interaction.options.getString('store_name') ? { storeName: interaction.options.getString('store_name')! } : {}),
          ...(interaction.options.getString('logo_url') ? { storeLogoUrl: interaction.options.getString('logo_url') } : {}),
          ...(interaction.options.getString('store_banner') ? { storeBannerUrl: interaction.options.getString('store_banner') } : {}),
          ...(interaction.options.getString('ticket_banner') ? { ticketBannerUrl: interaction.options.getString('ticket_banner') } : {}),
          ...(interaction.options.getString('invoice_banner') ? { invoiceBannerUrl: interaction.options.getString('invoice_banner') } : {}),
          ...(interaction.options.getString('feedback_banner') ? { feedbackBannerUrl: interaction.options.getString('feedback_banner') } : {}),
          embedColorsJson: JSON.stringify(colors),
        },
      });
      await interaction.editReply('✅ Đã cập nhật cấu hình thương hiệu **AngelOfBKM Store**!');
      return;
    }

    if (sub === 'roles') {
      const group = interaction.options.getString('group', true);
      const action = interaction.options.getString('action', true);
      const role = interaction.options.getRole('role', true);

      const field =
        group === 'admin'
          ? 'adminRoleIdsJson'
          : group === 'staff'
            ? 'staffRoleIdsJson'
            : 'recruitmentRoleIdsJson';
      const current = new Set(getRoleIds(settings[field]));
      if (action === 'add') current.add(role.id);
      else current.delete(role.id);

      await ctx.prisma.botSettings.update({
        where: { guildId: interaction.guildId },
        data: { [field]: JSON.stringify([...current]) },
      });

      await interaction.editReply(`✅ Đã ${action === 'add' ? 'thêm' : 'gỡ'} <@&${role.id}> trong nhóm **${group.toUpperCase()}**.`);
      return;
    }

    if (sub === 'channels') {
      const ticketCat = interaction.options.getChannel('ticket_category');
      const fb = interaction.options.getChannel('feedback_channel');
      const rec = interaction.options.getChannel('recruitment_review');
      const tlog = interaction.options.getChannel('ticket_log');
      const invCh = interaction.options.getChannel('invoice_channel');

      await ctx.prisma.botSettings.update({
        where: { guildId: interaction.guildId },
        data: {
          ...(fb ? { feedbackChannelId: fb.id } : {}),
          ...(rec ? { recruitmentReviewChannelId: rec.id } : {}),
          ...(tlog ? { ticketLogChannelId: tlog.id } : {}),
        },
      });
      if (ticketCat) {
        await ctx.prisma.ticketCategoryConfig.updateMany({
          where: { guildId: interaction.guildId },
          data: { discordCategoryId: ticketCat.id },
        });
      }
      if (tlog) {
        await setLogCategoryConfig(ctx.prisma, interaction.guildId, 'TICKET_LOG', tlog.id, true);
      }
      if (invCh) {
        await setLogCategoryConfig(ctx.prisma, interaction.guildId, 'PURCHASE_LOG', invCh.id, true);
      }
      const updates: string[] = [];
      if (ticketCat) updates.push(`🗂️ Danh mục ẩn lưu Ticket: **${ticketCat.name}** (\`${ticketCat.id}\`) — áp dụng cho toàn bộ loại Ticket`);
      if (tlog) updates.push(`📜 Kênh Log Đóng / Xóa Ticket: <#${tlog.id}>`);
      if (invCh) updates.push(`🧾 Kênh Thông Báo Hóa Đơn (.done): <#${invCh.id}>`);
      if (fb) updates.push(`🌟 Kênh Feedback: <#${fb.id}>`);
      if (rec) updates.push(`👥 Kênh Duyệt Tuyển Dụng: <#${rec.id}>`);
      await interaction.editReply(
        updates.length > 0
          ? `✅ Đã cập nhật cấu hình kênh thành công:\n${updates.map((u) => `• ${u}`).join('\n')}`
          : 'ℹ️ Bạn chưa chọn kênh nào để thay đổi.',
      );
      return;
    }

    if (sub === 'storefront') {
      const optionMapping: Array<{ opt: string; slug: string; label: string }> = [
        { opt: 'launcher', slug: 'launcher', label: '📁 LAUNCHER' },
        { opt: 'script_other', slug: 'script-other', label: '📁 SCRIPT-OTHER' },
        { opt: 'maps_other', slug: 'maps-other', label: '📁 MAPS-OTHER' },
        { opt: 'ui_launcher_other', slug: 'ui-launcher-other', label: '📁 UI-LAUNCHER-OTHER' },
        { opt: 'minecraft_modpack', slug: 'minecraft-modpack', label: '📁 MINECRAFT-MODPACK' },
        { opt: 'cay_thue', slug: 'cay-thue', label: '🎮 CÀY-THUÊ' },
        { opt: 'discord_bot', slug: 'discord-bot', label: '🤖 DISCORD-BOT' },
      ];

      const updatedLines: string[] = [];
      for (const m of optionMapping) {
        const ch = interaction.options.getChannel(m.opt);
        if (ch) {
          await setStorefrontRoom(ctx.prisma, interaction.guildId, m.slug, ch.id);
          updatedLines.push(`• **${m.label}** → <#${ch.id}> (\`${ch.id}\`)`);
        }
      }

      if (updatedLines.length === 0) {
        const current = await getStorefrontRoomMap(ctx.prisma, interaction.guildId);
        const lines = DEFAULT_PRODUCT_CATEGORIES.map((c) =>
          `• ${c.emoji} **${c.name}** (\`${c.slug}\`): ${current[c.slug] ? `<#${current[c.slug]}> (\`${current[c.slug]}\`)` : '*Chưa gắn room*'}`,
        );
        await interaction.editReply(`🛒 **Trạng thái liên kết Room Gian Hàng hiện tại:**\n${lines.join('\n')}`);
        return;
      }

      await interaction.editReply(
        `✅ Đã liên kết Room Gian Hàng thành công (sản phẩm đăng lên các room này sẽ tự hiện ngay trong Ticket Mua Hàng):\n${updatedLines.join('\n')}`,
      );
      return;
    }

    if (sub === 'logs') {
      const category = interaction.options.getString('category', true) as LogCategoryKey;
      const enabled = interaction.options.getBoolean('enabled', true);
      const channel = interaction.options.getChannel('channel');

      const existing = await ctx.prisma.logConfig.findUnique({
        where: { guildId_category: { guildId: interaction.guildId, category } },
      });
      const targetChannelId = channel?.id ?? existing?.channelId ?? null;

      await setLogCategoryConfig(ctx.prisma, interaction.guildId, category, targetChannelId, enabled);
      await interaction.editReply(
        `✅ Danh mục **${LOG_CATEGORIES[category].emoji} ${LOG_CATEGORIES[category].label}**: **${enabled ? '🟢 BẬT' : '🔴 TẮT'}**${
          targetChannelId ? ` → <#${targetChannelId}>` : ' *(Chưa gán kênh)*'
        }`,
      );
      return;
    }

    if (sub === 'payment') {
      await ctx.prisma.botSettings.update({
        where: { guildId: interaction.guildId },
        data: {
          ...(interaction.options.getString('bank_name') ? { bankName: interaction.options.getString('bank_name')! } : {}),
          ...(interaction.options.getString('bank_bin') ? { bankBin: interaction.options.getString('bank_bin')! } : {}),
          ...(interaction.options.getString('account_number') ? { bankAccountNumber: interaction.options.getString('account_number')! } : {}),
          ...(interaction.options.getString('account_holder') ? { bankAccountHolder: interaction.options.getString('account_holder')! } : {}),
          ...(interaction.options.getString('provider') ? { paymentProvider: interaction.options.getString('provider')! } : {}),
          ...(interaction.options.getString('qr_mode') ? { qrMode: interaction.options.getString('qr_mode')! } : {}),
        },
      });
      await dispatchSystemLog(ctx.prisma, ctx.client, {
        guildId: interaction.guildId,
        category: 'ADMIN_ACTION_LOG',
        action: 'PAYMENT_CONFIG_UPDATED',
        actorId: interaction.user.id,
        description: 'Đã cập nhật thông tin ngân hàng & cổng thanh toán.',
      });
      await interaction.editReply('✅ Đã cập nhật cấu hình thanh toán & ngân hàng thành công!');
      return;
    }

    if (sub === 'antispam') {
      const cfg = getAntiSpamConfig(settings);
      const enabled = interaction.options.getBoolean('enabled');
      if (enabled !== null) cfg.enabled = enabled;
      cfg.maxMessagesPerWindow = interaction.options.getInteger('max_messages') ?? cfg.maxMessagesPerWindow;
      cfg.windowSeconds = interaction.options.getInteger('window_seconds') ?? cfg.windowSeconds;
      cfg.maxDuplicates = interaction.options.getInteger('max_duplicates') ?? cfg.maxDuplicates;
      cfg.maxMentions = interaction.options.getInteger('max_mentions') ?? cfg.maxMentions;
      cfg.maxLinks = interaction.options.getInteger('max_links') ?? cfg.maxLinks;
      cfg.timeoutMinutes = interaction.options.getInteger('timeout_minutes') ?? cfg.timeoutMinutes;

      await ctx.prisma.botSettings.update({
        where: { guildId: interaction.guildId },
        data: { antiSpamConfigJson: JSON.stringify(cfg) },
      });
      await interaction.editReply(`✅ Đã lưu cấu hình **Anti-Spam** (${cfg.enabled ? '🟢 BẬT' : '🔴 TẮT'}).`);
      return;
    }

    if (sub === 'antiraid') {
      const cfg = getAntiRaidConfig(settings);
      const enabled = interaction.options.getBoolean('enabled');
      if (enabled !== null) cfg.enabled = enabled;
      cfg.joinThreshold = interaction.options.getInteger('join_threshold') ?? cfg.joinThreshold;
      cfg.joinWindowSeconds = interaction.options.getInteger('join_window_seconds') ?? cfg.joinWindowSeconds;
      cfg.minAccountAgeHours = interaction.options.getInteger('min_account_age_hours') ?? cfg.minAccountAgeHours;
      const qr = interaction.options.getRole('quarantine_role');
      if (qr) cfg.quarantineRoleId = qr.id;
      const autoLock = interaction.options.getBoolean('auto_lockdown');
      if (autoLock !== null) cfg.autoLockdown = autoLock;

      await ctx.prisma.botSettings.update({
        where: { guildId: interaction.guildId },
        data: { antiRaidConfigJson: JSON.stringify(cfg) },
      });
      await interaction.editReply(`✅ Đã lưu cấu hình **Anti-Raid** (${cfg.enabled ? '🟢 BẬT' : '🔴 TẮT'}).`);
      return;
    }

    if (sub === 'presence') {
      const text = interaction.options.getString('text', true).trim();
      const typeStr = interaction.options.getString('type') || 'PLAYING';
      const status = (interaction.options.getString('status') || 'online') as PresenceStatusData;
      const typeMap: Record<string, ActivityType> = {
        PLAYING: ActivityType.Playing,
        WATCHING: ActivityType.Watching,
        LISTENING: ActivityType.Listening,
        COMPETING: ActivityType.Competing,
      };
      ctx.client.user?.setPresence({
        status,
        activities: [{ name: text, type: typeMap[typeStr] ?? ActivityType.Playing }],
      });
      await interaction.editReply(`✅ Đã cập nhật trạng thái bot: **${typeStr === 'PLAYING' ? 'Đang chơi' : typeStr}** \`${text}\` (\`${status}\`).`);
      return;
    }

    if (sub === 'backup') {
      const res = await createDatabaseBackup(ctx.prisma);
      if (res.success) {
        await interaction.editReply(
          `✅ Sao lưu cơ sở dữ liệu thành công!\n• Phương thức: \`${res.method}\`\n• Kích thước: **${((res.sizeBytes || 0) / 1024).toFixed(1)} KB**`,
        );
      } else {
        await interaction.editReply(`❌ Sao lưu thất bại: ${res.error}`);
      }
    }
  },
};

export const dashboardCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('dashboard')
    .setDescription('Bảng điều khiển thống kê doanh thu & vận hành AngelOfBKM Store (Admin)'),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isAdminMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Quản trị viên mới có thể xem Dashboard.', flags: MessageFlags.Ephemeral });
      return;
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const { year, month } = getCurrentYearMonthVN();
    const { start, end } = getMonthBoundsVN(year, month);

    const [
      totalPaidAgg,
      monthPaidAgg,
      pendingOrders,
      activeTickets,
      totalTickets,
      activeProducts,
      totalCustomers,
      activeStaff,
      pendingApps,
      feedbackAgg,
    ] = await Promise.all([
      ctx.prisma.order.aggregate({
        where: { guildId: interaction.guildId, status: ORDER_STATUS.PAID },
        _sum: { amount: true },
        _count: { id: true },
      }),
      ctx.prisma.order.aggregate({
        where: { guildId: interaction.guildId, status: ORDER_STATUS.PAID, paidAt: { gte: start, lt: end } },
        _sum: { amount: true },
        _count: { id: true },
      }),
      ctx.prisma.order.count({ where: { guildId: interaction.guildId, status: ORDER_STATUS.PENDING } }),
      ctx.prisma.ticket.count({
        where: { guildId: interaction.guildId, status: { in: [TICKET_STATUS.OPEN, TICKET_STATUS.CLAIMED] } },
      }),
      ctx.prisma.ticket.count({ where: { guildId: interaction.guildId } }),
      ctx.prisma.product.count({ where: { isAvailable: true } }),
      ctx.prisma.user.count({ where: { completedOrders: { gt: 0 } } }),
      ctx.prisma.staff.count({ where: { guildId: interaction.guildId, isActive: true } }),
      ctx.prisma.application.count({ where: { guildId: interaction.guildId, status: 'PENDING' } }),
      ctx.prisma.feedback.aggregate({
        where: { status: 'APPROVED' },
        _avg: { rating: true },
        _count: { id: true },
      }),
    ]);

    const card = await buildStudioCard({
      settings,
      title: '📊 ANGELOFBKM MANAGEMENT DASHBOARD',
      subtitle: `> 📅 **Tháng ${month}/${year}** • **${settings.storeName}**`,
      fields: [
        {
          label: `💰 **Doanh thu Tháng ${month}/${year}**`,
          value: `**${formatVND(monthPaidAgg._sum.amount || 0, 'đ')}** (${monthPaidAgg._count.id} đơn thành công)`,
        },
        {
          label: '🏦 **Tổng doanh thu tích lũy**',
          value: `**${formatVND(totalPaidAgg._sum.amount || 0, 'đ')}** (${totalPaidAgg._count.id} đơn đã thanh toán)`,
        },
        { label: '🟡 **Đơn đang chờ thanh toán**', value: `**${pendingOrders}** đơn` },
        { label: '🎫 **Hệ thống Ticket**', value: `Đang mở: **${activeTickets}** • Tổng cộng: **${totalTickets}**` },
        { label: '🛍️ **Sản phẩm & Khách hàng**', value: `Đang bán: **${activeProducts}** SP • Khách đã mua: **${totalCustomers}**` },
        {
          label: '⭐ **Đánh giá khách hàng**',
          value: `${feedbackAgg._avg.rating ? feedbackAgg._avg.rating.toFixed(2) : 'N/A'}/5 (${feedbackAgg._count.id} lượt)`,
        },
        { label: '🛡️ **Đội ngũ & Tuyển dụng**', value: `Staff hoạt động: **${activeStaff}** • Đơn chờ duyệt: **${pendingApps}**` },
        {
          label: '🌐 **Cổng thanh toán Webhook**',
          value: ctx.webhookRunning ? `🟢 Online (Port ${ctx.webhookPort})` : '⚪ Standby',
        },
      ],
    });

    await interaction.editReply(asEditReplyPayload(card));
  },
};

export const botStatusCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('bot-status')
    .setDescription('Kiểm tra trạng thái sức khỏe, độ trễ và tài nguyên của AngelOfBKM Bot'),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const dbStart = Date.now();
    await ctx.prisma.$queryRaw`SELECT 1`;
    const dbLatency = Date.now() - dbStart;

    const panelCount = await ctx.prisma.persistentPanel.count({ where: { guildId: interaction.guildId } });
    const uptimeSec = Math.floor((Date.now() - ctx.startedAt.getTime()) / 1000);
    const memMb = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);

    const card = await buildStudioCard({
      settings,
      title: `🤖 SYSTEM STATUS – ${settings.botName.toUpperCase()}`,
      subtitle: `> 🟢 **${settings.systemName}** đang hoạt động ổn định`,
      fields: [
        { label: '🟢 **Uptime**', value: formatDuration(uptimeSec) },
        { label: '📡 **Discord Ping**', value: `${Math.max(0, ctx.client.ws.ping)} ms` },
        { label: '🗄️ **Database Ping**', value: `${dbLatency} ms (Connected)` },
        { label: '💳 **Webhook Server**', value: ctx.webhookRunning ? `🟢 Running :${ctx.webhookPort}` : '⚪ Disabled' },
        { label: '📌 **Persistent Panels**', value: `${panelCount} panels tracked` },
        { label: '🧠 **Memory (RSS)**', value: `${memMb} MB (Node ${process.version})` },
        { label: '🕒 **Timezone**', value: 'Asia/Ho_Chi_Minh (GMT+7)' },
        { label: '🏠 **Servers**', value: `${ctx.client.guilds.cache.size}` },
      ],
    });

    await interaction.editReply(asEditReplyPayload(card));
  },
};

export const adminConfigCommands: SlashCommand[] = [
  setupCommand,
  configCommand,
  dashboardCommand,
  botStatusCommand,
];
