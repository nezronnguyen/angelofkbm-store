import { ChatInputCommandInteraction, GuildMember, Message, MessageFlags, PermissionFlagsBits, SlashCommandBuilder, TextChannel } from 'discord.js';
import { BotContext, PrefixCommand, SlashCommand } from '../../types/discord';
import { ORDER_STATUS } from '../../config/constants';
import { env } from '../../config/env';
import { getOrCreateSettings } from '../../services/settingsService';
import { isAdminMember, isStaffMember } from '../../utils/permissions';
import { createBrandEmbed } from '../../utils/brand';
import { formatVND, truncate } from '../../utils/format';
import { formatDateTimeVN } from '../../utils/time';
import { dispatchSystemLog } from '../logging/loggingService';
import {
  buildNewOrderMessage,
  buildOrderActionRow,
  buildOrderQRMessage,
  buildQuickQRMessage,
  createCustomPricedOrder,
  parseQuickVndAmount,
} from './orderService';
import { asEditReplyPayload, buildStudioCard } from '../../utils/componentsV2';
import { confirmOrderManually, updateOrderStatusAdmin } from '../payment/paymentService';

/**
 * Prefix command: .qr [order_id | amount [content]]
 * Strictly Admin-only. Guaranteed to work in ANY channel and ANY scenario:
 * 1. Explicit order code (.qr AOBKM-...) -> shows that order's exact VietQR.
 * 2. Quick amount (.qr 500k [nội dung] / .qr 500000) -> instantly generates VietQR for that amount.
 * 3. No args in a channel with a PENDING order -> shows that order's exact VietQR.
 * 4. No args in any other channel -> instantly generates the Store's official VietQR card.
 */
export const qrPrefixCommand: PrefixCommand = {
  name: 'qr',
  prefix: env.QR_PREFIX,
  description: 'Hiển thị mã QR thanh toán ở mọi kênh (Chỉ Admin)',
  async execute(message: Message, args: string[], ctx: BotContext) {
    if (!message.guildId) return;

    const settings = await getOrCreateSettings(ctx.prisma, message.guildId);
    const member =
      message.member ||
      (message.guild ? await message.guild.members.fetch(message.author.id).catch(() => null) : null);

    if (!isAdminMember(member, settings)) {
      await message.reply('❌ Chỉ **Quản trị viên (Admin)** mới có quyền sử dụng lệnh `.qr`.');
      return;
    }

    const firstArg = args[0]?.trim();

    // Case 1: Explicit Order ID (.qr AOBKM-YYYYMMDD-0001)
    if (firstArg && /^AOBKM[- ]?\d{8}[- ]?\d{4,6}$/i.test(firstArg)) {
      const normalized = firstArg.toUpperCase();
      const order = await ctx.prisma.order.findUnique({ where: { orderCode: normalized } });
      if (order) {
        const qrPayload = await buildOrderQRMessage(ctx.prisma, order);
        await message.reply(qrPayload);
        return;
      }
    }

    // Case 2: Quick custom amount (.qr 500k [nội dung] / .qr 500000 [nội dung])
    const quickAmount = parseQuickVndAmount(firstArg);
    if (quickAmount !== null) {
      const customContent = args.slice(1).join(' ').trim() || undefined;
      const qrPayload = await buildQuickQRMessage(ctx.prisma, message.guildId, {
        amount: quickAmount,
        transferContent: customContent,
      });
      await message.reply(qrPayload);
      return;
    }

    // Case 3: Active PENDING order inside current channel (e.g. Purchase Ticket)
    if (!firstArg) {
      const pendingOrder = await ctx.prisma.order.findFirst({
        where: { channelId: message.channelId, status: ORDER_STATUS.PENDING },
        orderBy: { createdAt: 'desc' },
      });
      if (pendingOrder) {
        const qrPayload = await buildOrderQRMessage(ctx.prisma, pendingOrder);
        await message.reply(qrPayload);
        return;
      }
    }

    // Case 4: Anywhere else -> always immediately display Store VietQR card (with optional custom memo)
    const memo = args.join(' ').trim() || undefined;
    const quickPayload = await buildQuickQRMessage(ctx.prisma, message.guildId, {
      transferContent: memo,
    });
    await message.reply(quickPayload);
  },
};

export const orderInfoCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('order-info')
    .setDescription('Tra cứu thông tin chi tiết đơn hàng')
    .addStringOption((o) => o.setName('order_id').setDescription('Mã đơn hàng (vd: AOBKM-20261230-0001)').setRequired(true)),
  async execute(interaction: ChatInputCommandInteraction, ctx: BotContext) {
    if (!interaction.guildId) return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const code = interaction.options.getString('order_id', true).trim().toUpperCase();
    const order = await ctx.prisma.order.findUnique({
      where: { orderCode: code },
      include: { invoice: true, transactions: true },
    });

    if (!order) {
      await interaction.editReply(`❌ Không tìm thấy đơn hàng \`${code}\`.`);
      return;
    }

    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const member = interaction.member as GuildMember | null;
    if (order.userId !== interaction.user.id && !isStaffMember(member, settings)) {
      await interaction.editReply('❌ Bạn chỉ có thể xem đơn hàng của chính mình.');
      return;
    }

    const statusBadge: Record<string, string> = {
      PENDING: '🟡 WAITING FOR PAYMENT',
      PAID: '🟢 PAYMENT COMPLETED',
      FAILED: '🔴 FAILED',
      CANCELLED: '⚫ CANCELLED',
      REFUNDED: '🟣 REFUNDED',
    };

    const card = await buildStudioCard({
      settings,
      title: `🧾 THÔNG TIN ĐƠN HÀNG – ${order.orderCode}`,
      subtitle: `> ${statusBadge[order.status] || order.status}`,
      fields: [
        { label: '👤 **Khách hàng**', value: `<@${order.userId}>` },
        { label: '🛍️ **Sản phẩm**', value: `**${order.productNameSnapshot}**` },
        { label: '💰 **Số tiền**', value: `**${formatVND(order.amount)}**` },
        { label: '📝 **Nội dung CK**', value: `\`${order.transferContent}\`` },
        { label: '🧾 **Mã hóa đơn**', value: order.invoice ? `\`${order.invoice.invoiceCode}\`` : 'Chưa phát hành' },
        { label: '📅 **Ngày tạo**', value: formatDateTimeVN(order.createdAt) },
        { label: '✅ **Hoàn thành**', value: order.paidAt ? formatDateTimeVN(order.paidAt) : 'Chưa hoàn thành' },
      ],
    });

    await interaction.editReply(asEditReplyPayload(card));
  },
};

export const orderConfirmCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('order-confirm')
    .setDescription('Xác nhận thanh toán thủ công cho đơn hàng (Chỉ Quản trị viên)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption((o) => o.setName('order_id').setDescription('Mã đơn hàng (vd: AOBKM-20261230-0001)').setRequired(true))
    .addStringOption((o) => o.setName('note').setDescription('Ghi chú xác minh (vd: Đã đối soát sao kê ngân hàng)').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isAdminMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({
        content: '❌ Chỉ Quản trị viên được ủy quyền mới có thể xác nhận thanh toán thủ công.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
      const { order, invoice } = await confirmOrderManually(
        ctx.prisma,
        ctx.client,
        interaction.options.getString('order_id', true),
        interaction.user.id,
        interaction.options.getString('note') || undefined,
      );
      await interaction.editReply(
        `✅ Đã xác nhận thanh toán thủ công cho đơn \`${order.orderCode}\`!\n🧾 Hóa đơn \`${invoice.invoiceCode}\` đã được xuất tự động vào kênh <#${order.channelId}>.`,
      );
    } catch (err) {
      await interaction.editReply(`❌ ${err instanceof Error ? err.message : String(err)}`);
    }
  },
};

export const orderCancelCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('order-cancel')
    .setDescription('Hủy đơn hàng đang chờ thanh toán (Admin/Staff)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addStringOption((o) => o.setName('order_id').setDescription('Mã đơn hàng').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Lý do hủy').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isStaffMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Staff/Admin mới có thể hủy đơn hàng.', flags: MessageFlags.Ephemeral });
      return;
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
      const updated = await updateOrderStatusAdmin(
        ctx.prisma,
        ctx.client,
        interaction.options.getString('order_id', true),
        'CANCELLED',
        interaction.user.id,
        interaction.options.getString('reason') || undefined,
      );
      await interaction.editReply(`✅ Đã hủy đơn hàng \`${updated.orderCode}\`.`);
    } catch (err) {
      await interaction.editReply(`❌ ${err instanceof Error ? err.message : String(err)}`);
    }
  },
};

export const orderRefundCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('order-refund')
    .setDescription('Đánh dấu hoàn tiền đơn hàng đã thanh toán (Chỉ Quản trị viên)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption((o) => o.setName('order_id').setDescription('Mã đơn hàng').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Lý do hoàn tiền').setRequired(true)),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isAdminMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Quản trị viên mới có thể hoàn tiền đơn hàng.', flags: MessageFlags.Ephemeral });
      return;
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
      const updated = await updateOrderStatusAdmin(
        ctx.prisma,
        ctx.client,
        interaction.options.getString('order_id', true),
        'REFUNDED',
        interaction.user.id,
        interaction.options.getString('reason', true),
      );
      await interaction.editReply(`🟣 Đã đánh dấu hoàn tiền (REFUNDED) cho đơn hàng \`${updated.orderCode}\` và cập nhật thống kê doanh thu.`);
    } catch (err) {
      await interaction.editReply(`❌ ${err instanceof Error ? err.message : String(err)}`);
    }
  },
};

export const orderCreateCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('order-create')
    .setDescription('Staff tự đặt giá & tạo đơn thanh toán QR tự động cho khách hàng')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addStringOption((o) => o.setName('product').setDescription('Tên sản phẩm / Dịch vụ (từ Website hoặc Danh mục Store)').setRequired(true).setMaxLength(160))
    .addStringOption((o) => o.setName('price').setDescription('Giá tiền (VNĐ — VD: 500k, 1m5, 500000)').setRequired(true))
    .addUserOption((o) => o.setName('customer').setDescription('Khách hàng (bỏ trống nếu đang trong ticket sẽ tự lấy chủ ticket)').setRequired(false))
    .addStringOption((o) => o.setName('note').setDescription('Ghi chú / Link sản phẩm từ Website (tùy chọn)').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guild || !interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const ticket = await ctx.prisma.ticket.findUnique({ where: { channelId: interaction.channelId } });
    const catConfig = ticket
      ? await ctx.prisma.ticketCategoryConfig.findUnique({
          where: { guildId_key: { guildId: interaction.guildId, key: ticket.categoryKey } },
        })
      : null;

    if (!isStaffMember(interaction.member as GuildMember | null, settings, catConfig?.staffRoleId)) {
      await interaction.reply({ content: '❌ Chỉ Staff / Admin mới có quyền tạo đơn và đặt giá.', flags: MessageFlags.Ephemeral });
      return;
    }

    const productName = interaction.options.getString('product', true).trim();
    const priceRaw = interaction.options.getString('price', true).trim();
    const note = interaction.options.getString('note')?.trim() || null;
    const price = parseQuickVndAmount(priceRaw);

    if (!price || price < 1000) {
      await interaction.reply({
        content: `❌ Giá tiền \`${priceRaw}\` không hợp lệ (hãy nhập >= 1.000 VNĐ, vd: \`500k\`, \`1m5\`, \`500000\`).`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const customerOpt = interaction.options.getUser('customer');
    const customerId = customerOpt?.id || ticket?.creatorId || interaction.user.id;
    const customerUser = customerOpt || (await ctx.client.users.fetch(customerId).catch(() => null));

    try {
      const order = await createCustomPricedOrder(ctx.prisma, {
        guildId: interaction.guildId,
        ticketId: ticket?.id ?? null,
        channelId: interaction.channelId,
        customer: {
          id: customerId,
          username: customerUser?.username || customerId,
          displayName: customerUser?.displayName || customerUser?.username || customerId,
          avatarUrl: customerUser?.displayAvatarURL() || null,
        },
        productName,
        price,
        staffId: interaction.user.id,
        notes: note,
      });

      const actionRow = buildOrderActionRow(order.orderCode);
      const orderMsg = await buildNewOrderMessage(settings, order, {
        topText: `🔔 <@${order.userId}> — Staff <@${interaction.user.id}> đã chốt đơn hàng \`${order.orderCode}\` (**${formatVND(order.amount, 'VNĐ')}**)!`,
        note,
        actionRow,
      });
      const qrPayload = await buildOrderQRMessage(ctx.prisma, order);

      const channel = interaction.channel as TextChannel | null;
      if (channel && 'send' in channel) {
        await channel.send(orderMsg);
        await channel.send(qrPayload);
      }

      await dispatchSystemLog(ctx.prisma, ctx.client, {
        guildId: interaction.guildId,
        category: 'PURCHASE_LOG',
        action: 'STAFF_ORDER_CREATED',
        actorId: interaction.user.id,
        targetId: order.userId,
        channelId: interaction.channelId,
        description: `Staff <@${interaction.user.id}> đã tạo đơn \`${order.orderCode}\` (**${order.productNameSnapshot}** – ${formatVND(order.amount)}).`,
      });

      await interaction.editReply(`✅ Đã tạo đơn \`${order.orderCode}\` (**${formatVND(order.amount, 'VNĐ')}**) và gửi mã QR thanh toán tự động!`);
    } catch (err) {
      await interaction.editReply(`❌ ${err instanceof Error ? err.message : String(err)}`);
    }
  },
};

export const orderSlashCommands: SlashCommand[] = [
  orderCreateCommand,
  orderInfoCommand,
  orderConfirmCommand,
  orderCancelCommand,
  orderRefundCommand,
];
