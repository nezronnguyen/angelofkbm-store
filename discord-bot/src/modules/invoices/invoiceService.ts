import { Client, EmbedBuilder, MessageCreateOptions, TextChannel } from 'discord.js';
import { Invoice, Order, PrismaClient } from '@prisma/client';
import { getOrCreateSettings } from '../../services/settingsService';
import { createBrandEmbed } from '../../utils/brand';
import { asMessagePayload, buildStudioCard } from '../../utils/componentsV2';
import { formatVND } from '../../utils/format';
import { formatDateTimeVN } from '../../utils/time';
import { logger } from '../../utils/logger';
import { dispatchSystemLog } from '../logging/loggingService';
import { recordStaffActivity } from '../staff/staffService';
import { assignCustomerRole } from '../autorole/autoRoleService';

export function buildInvoiceEmbed(
  settings: Awaited<ReturnType<typeof getOrCreateSettings>>,
  order: Order,
  invoice: Invoice,
): EmbedBuilder {
  const completedAt = formatDateTimeVN(order.paidAt || invoice.issuedAt);

  return createBrandEmbed(settings, {
    colorType: 'invoice',
    title: '🧾 HÓA ĐƠN MUA HÀNG',
    description: [
      `Cảm ơn <@${order.userId}> đã mua hàng tại **${settings.storeName.toUpperCase()}**!`,
      '',
      '━━━━━━━━━━━━━━━━━━━━',
      '',
      `👤 **Khách hàng:** <@${order.userId}>`,
      '',
      `🛍️ **Sản phẩm:** ${order.productNameSnapshot}`,
      '',
      `💰 **Giá tiền:** ${formatVND(order.amount, 'VNĐ')}`,
      '',
      `🧾 **Mã đơn hàng:** \`${order.orderCode}\``,
      '',
      `💳 **Phương thức:** ${order.paymentMethod}`,
      '',
      `📅 **Hoàn thành:** ${completedAt}`,
      '',
      `🟢 **Trạng thái:** PAYMENT COMPLETED`,
      '',
      '━━━━━━━━━━━━━━━━━━━━',
      '',
      `${settings.storeName.toUpperCase()} | Xác nhận tự động bởi hệ thống.`,
    ].join('\n'),
    includeThumbnail: true,
    bannerType: 'invoice',
    footerText: `Invoice ID: ${invoice.invoiceCode} • ${settings.systemName}`,
  });
}

export async function buildInvoiceMessage(
  settings: Awaited<ReturnType<typeof getOrCreateSettings>>,
  order: Order,
  invoice: Invoice,
  customerAvatarUrl?: string | null,
): Promise<MessageCreateOptions> {
  const completedDate = order.paidAt || invoice.issuedAt;
  const unixTs = Math.floor(completedDate.getTime() / 1000);
  const card = await buildStudioCard({
    settings,
    accentColor: 0x00e639,
    topText: `🔔 <@${order.userId}> - Đơn hàng của bạn đã hoàn tất!`,
    title: '🧾 HÓA ĐƠN MUA HÀNG',
    subtitle: `Cảm ơn <@${order.userId}> đã mua hàng tại **${settings.storeName.toUpperCase()}**!`,
    customThumbnailUrl: customerAvatarUrl || null,
    includeLogo: !customerAvatarUrl,
    fields: [
      { label: '↪️ **Khách hàng**', value: `<@${order.userId}>` },
      { label: '↪️ **Sản phẩm**', value: order.productNameSnapshot },
      { label: '↪️ **Giá tiền**', value: `**${formatVND(order.amount, 'VNĐ')}**` },
      { label: '↪️ **Mã đơn hàng**', value: `\`${order.orderCode}\`` },
      { label: '↪️ **Hoàn thành lúc**', value: `<t:${unixTs}:F>` },
    ],
    footer: `${settings.storeName.toUpperCase()} | Xác nhận tự động bởi hệ thống`,
  });
  return asMessagePayload(card);
}

/**
 * Dispatches the official purchase invoice into the ticket channel, assigns Customer Role,
 * records Staff assistance metrics, and writes Purchase & Payment logs.
 */
export async function deliverPurchaseInvoice(
  prisma: PrismaClient,
  client: Client | null,
  order: Order,
  invoice: Invoice,
  meta: {
    provider: string;
    providerTxId?: string;
    verifiedBy?: string;
    bankName?: string | null;
    accountNumber?: string | null;
  } = { provider: 'SEPAY' },
): Promise<{ sent: boolean; messageId?: string }> {
  const settings = await getOrCreateSettings(prisma, order.guildId);
  let sentMessageId: string | undefined;

  if (client) {
    try {
      const channel = await client.channels.fetch(order.channelId).catch(() => null);
      if (channel && channel.isTextBased() && 'send' in channel) {
        const buyerUser = await client.users.fetch(order.userId).catch(() => null);
        const buyerAvatar = buyerUser?.displayAvatarURL({ size: 256 }) || null;
        const invoicePayload = await buildInvoiceMessage(settings, order, invoice, buyerAvatar);
        const msg = await (channel as TextChannel).send(invoicePayload);
        sentMessageId = msg.id;

        await prisma.invoice.update({
          where: { id: invoice.id },
          data: { messageId: msg.id, channelId: order.channelId },
        });
      }
    } catch (err) {
      logger.error('Failed to send invoice message to ticket channel', {
        orderCode: order.orderCode,
        channelId: order.channelId,
        error: String(err),
      });
    }

    // Automatically grant Customer Role if configured
    try {
      const guild = await client.guilds.fetch(order.guildId).catch(() => null);
      if (guild) {
        await assignCustomerRole(prisma, guild, order.userId);
      }
    } catch (err) {
      logger.warn('Failed to auto-assign customer role', { userId: order.userId, error: String(err) });
    }
  }

  // Record staff assisted purchase if ticket was claimed or staff assigned
  const assistingStaffId = order.staffId || (await resolveTicketStaff(prisma, order.ticketId));
  if (assistingStaffId) {
    await recordStaffActivity(prisma, {
      guildId: order.guildId,
      staffUserId: assistingStaffId,
      actionType: 'ORDER_ASSIST',
      targetId: order.userId,
      ticketId: order.ticketId ?? undefined,
      orderId: order.id,
      details: `Hỗ trợ hoàn tất đơn hàng ${order.orderCode} (${order.productNameSnapshot} - ${formatVND(order.amount)})`,
    });
  }

  await dispatchSystemLog(prisma, client, {
    guildId: order.guildId,
    category: 'PURCHASE_LOG',
    action: 'ORDER_COMPLETED',
    actorId: meta.verifiedBy || order.userId,
    targetId: order.userId,
    channelId: order.channelId,
    result: 'SUCCESS',
    description: `Đơn hàng \`${order.orderCode}\` đã hoàn tất và xuất hóa đơn \`${invoice.invoiceCode}\`.`,
    fields: [
      { name: '🛍️ Sản phẩm', value: order.productNameSnapshot, inline: true },
      { name: '💰 Số tiền', value: formatVND(order.amount), inline: true },
      { name: '💳 Phương thức', value: order.paymentMethod, inline: true },
      { name: '🧾 Mã hóa đơn', value: `\`${invoice.invoiceCode}\``, inline: true },
    ],
  });

  await dispatchSystemLog(prisma, client, {
    guildId: order.guildId,
    category: 'PAYMENT_LOG',
    action: 'INCOMING_TRANSFER_VERIFIED',
    actorId: meta.verifiedBy && /^\d+$/.test(meta.verifiedBy) ? meta.verifiedBy : undefined,
    targetId: order.userId,
    channelId: order.channelId,
    result: 'SUCCESS',
    title: `💰 BIẾN ĐỘNG SỐ DƯ – NHẬN +${formatVND(order.amount, 'VNĐ')}`,
    description: `✅ Đã nhận tiền và **tự động khớp đơn hàng \`${order.orderCode}\`** qua **${meta.provider}**!`,
    fields: [
      { name: '💵 Số tiền nhận', value: `**+${formatVND(order.amount, 'VNĐ')}**`, inline: true },
      { name: '🏦 Ngân hàng', value: meta.bankName || settings.bankName || 'Bank Transfer', inline: true },
      { name: '🔢 Tài khoản nhận', value: `\`${meta.accountNumber || settings.bankAccountNumber || 'N/A'}\``, inline: true },
      { name: '📝 Nội dung CK', value: `\`${order.transferContent}\``, inline: false },
      { name: '🧾 Mã đơn / Hóa đơn', value: `\`${order.orderCode}\` / \`${invoice.invoiceCode}\``, inline: true },
      { name: '🔑 Mã giao dịch', value: `\`${meta.providerTxId || 'MANUAL'}\``, inline: true },
    ],
  });

  return { sent: Boolean(sentMessageId), messageId: sentMessageId };
}

async function resolveTicketStaff(prisma: PrismaClient, ticketId: number | null): Promise<string | null> {
  if (!ticketId) return null;
  const ticket = await prisma.ticket.findUnique({ where: { id: ticketId }, select: { claimedById: true } });
  return ticket?.claimedById ?? null;
}
