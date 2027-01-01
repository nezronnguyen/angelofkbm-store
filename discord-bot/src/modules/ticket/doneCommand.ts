import {
  Collection,
  Message,
  MessageFlags,
  TextChannel,
  WebhookClient,
} from 'discord.js';
import { Order, PrismaClient } from '@prisma/client';
import { CUSTOM_IDS, ORDER_STATUS, TICKET_STATUS } from '../../config/constants';
import { env } from '../../config/env';
import { ensureUser, nextSequence } from '../../database/prisma';
import { getOrCreateSettings } from '../../services/settingsService';
import { BotContext, PrefixCommand } from '../../types/discord';
import { asMessagePayload, buildStudioCard, fetchCachedAttachment } from '../../utils/componentsV2';
import { formatVND, truncate } from '../../utils/format';
import { isStaffMember } from '../../utils/permissions';
import { formatDateCompactVN } from '../../utils/time';
import { logger } from '../../utils/logger';
import { assignCustomerRole } from '../autorole/autoRoleService';
import { dispatchSystemLog } from '../logging/loggingService';
import { createCustomPricedOrder, parseQuickVndAmount } from '../orders/orderService';
import { recordStaffActivity } from '../staff/staffService';
import { exportTicketTranscriptFile, messageHasCustomId, refreshTicketControlMessage } from './ticketService';

interface ExtractedTicketPurchase {
  productName: string;
  amount: number;
  proofImageUrl: string | null;
  proofImageName: string | null;
}

const IGNORED_SHORT_MESSAGES = new Set([
  'hi',
  'hello',
  'helo',
  'alo',
  'chao',
  'chào',
  'ok',
  'oke',
  'okie',
  'vâng',
  'vang',
  'dạ',
  'da',
  'uh',
  'ừ',
  'done',
  'xong',
  'rồi',
  'roi',
  'đã ck',
  'da ck',
  'ck rồi',
  'ck roi',
  'đã chuyển',
  'da chuyen',
  'đã chuyển khoản',
  'da chuyen khoan',
  'bank rồi',
  'bank roi',
  'cảm ơn',
  'cam on',
  'thanks',
  'thank you',
  'ty',
]);

const PAYMENT_CHATTER_REGEX =
  /^(?:mình|em|anh|chị|tôi|mk|m)?\s*(?:đã|da)?\s*(?:ck|chuyển|chuyen|bank|gửi|gui|thanh toán|thanh toan|send)\s*(?:rồi|roi|xong|bill|ảnh|anh|tiền|tien|nha|nhé|nhe|ạ|a)?[.!?\s]*$|^(?:check|kt|kiểm tra|kiem tra)\s*(?:giúp|giup|bill|hộ|ho|mình|em|nha|nhé|nhe|ạ)?[.!?\s]*$/i;

function isImageAttachment(att: { contentType?: string | null; name?: string | null; url: string }): boolean {
  if (att.contentType && att.contentType.toLowerCase().startsWith('image/')) return true;
  const target = (att.name || att.url).toLowerCase().split('?')[0];
  return /\.(png|jpe?g|webp|gif)$/i.test(target);
}

/**
 * Parses optional `.done` command arguments:
 * - `.done` (auto-read everything from chat)
 * - `.done 760k 1x Boost Server Discord`
 * - `.done 1x Boost Server Discord | 760k`
 * - `.done 760000`
 */
export function parseDoneArgs(args: string[]): { amount?: number; productName?: string } {
  const joined = args.join(' ').trim();
  if (!joined) return {};

  if (joined.includes('|')) {
    const parts = joined.split('|').map((s) => s.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const a0 = parseQuickVndAmount(parts[0]);
      const a1 = parseQuickVndAmount(parts[1]);
      if (a0 !== null && a1 === null) return { amount: a0, productName: parts.slice(1).join(' | ') };
      if (a1 !== null) return { amount: a1, productName: parts[0] };
    }
  }

  const firstAmt = parseQuickVndAmount(args[0]);
  if (firstAmt !== null) {
    const rest = args.slice(1).join(' ').trim();
    return { amount: firstAmt, ...(rest ? { productName: rest } : {}) };
  }

  const lastAmt = parseQuickVndAmount(args[args.length - 1]);
  if (lastAmt !== null && args.length > 1) {
    return { amount: lastAmt, productName: args.slice(0, -1).join(' ').trim() };
  }

  return { productName: joined };
}

/**
 * Reads ticket chat history to automatically extract:
 * 1. What product the buyer asked to buy (from buyer messages and/or prior `.qr` commands)
 * 2. Exact VND price (from existing DB order, prior `.qr <amount>`, or price mentioned in chat)
 * 3. Transfer proof image uploaded by the buyer (falling back to latest non-bot image in ticket)
 */
async function extractPurchaseDetailsFromChat(
  channel: TextChannel,
  creatorId: string,
  commandMessageId: string,
  existingOrder: Order | null,
  explicitArgs: { amount?: number; productName?: string },
): Promise<ExtractedTicketPurchase> {
  const fetched: Collection<string, Message> = await channel.messages.fetch({ limit: 100 }).catch(() => new Collection());
  const chronological = [...fetched.values()]
    .filter((m) => m.id !== commandMessageId)
    .sort((a, b) => a.createdTimestamp - b.createdTimestamp);

  let proofImageUrl: string | null = null;
  let proofImageName: string | null = null;
  let fallbackImageUrl: string | null = null;
  let fallbackImageName: string | null = null;

  const buyerProductLines: string[] = [];
  let qrAmount: number | null = null;
  let qrProduct: string | null = null;
  let mentionedAmount: number | null = null;

  for (const msg of chronological) {
    if (msg.author.bot) continue;

    // 1. Detect transfer proof images (prioritize buyer's latest image attachment)
    for (const att of msg.attachments.values()) {
      if (isImageAttachment(att)) {
        if (msg.author.id === creatorId) {
          proofImageUrl = att.url;
          proofImageName = att.name || 'payment-proof.png';
        } else {
          fallbackImageUrl = att.url;
          fallbackImageName = att.name || 'payment-proof.png';
        }
      }
    }

    const text = (msg.content || '').trim();
    if (!text) continue;

    // 2. Detect prior `.qr <amount> [product]` commands sent by Staff in this ticket
    if (/^\.qr(\s|$)/i.test(text)) {
      const qrParts = text.replace(/^\.qr\s*/i, '').trim().split(/\s+/).filter(Boolean);
      if (qrParts.length > 0) {
        const amt = parseQuickVndAmount(qrParts[0]);
        if (amt !== null) {
          qrAmount = amt;
          const desc = qrParts.slice(1).join(' ').trim();
          if (desc) qrProduct = desc;
        }
      }
      continue;
    }

    // Ignore other prefix commands
    if (/^[.!\/]/.test(text)) continue;

    // 3. Collect meaningful product messages from the buyer
    if (msg.author.id === creatorId) {
      const normalized = text.toLowerCase().replace(/[.!?,]+$/g, '').trim();
      if (!IGNORED_SHORT_MESSAGES.has(normalized) && !PAYMENT_CHATTER_REGEX.test(normalized) && text.length >= 2) {
        buyerProductLines.push(text);
      }
    }

    // 4. Scan for explicit VND price mention (e.g. "760k", "500.000", "1m5", "500.000đ")
    const priceMatch = text.match(/\b(\d+(?:[.,]\d+)?\s*[km]|\d+m\d+|\d{1,3}(?:[.,]\d{3})+)(?:\s*(?:vnd|vnđ|đ|d))?\b/i);
    if (priceMatch) {
      const candidate = parseQuickVndAmount(priceMatch[1].replace(/\s+/g, ''));
      if (candidate !== null && candidate >= 1000 && candidate <= 500_000_000) {
        mentionedAmount = candidate;
      }
    }
  }

  // Resolve final product name
  const resolvedProductName =
    explicitArgs.productName ||
    existingOrder?.productNameSnapshot ||
    qrProduct ||
    (buyerProductLines.length > 0 ? truncate(buyerProductLines.slice(0, 2).join(' • '), 240) : 'Sản phẩm AngelOfBKM Store');

  // Resolve final amount
  const resolvedAmount =
    explicitArgs.amount ??
    existingOrder?.amount ??
    qrAmount ??
    mentionedAmount ??
    0;

  return {
    productName: resolvedProductName,
    amount: resolvedAmount,
    proofImageUrl: proofImageUrl || fallbackImageUrl,
    proofImageName: proofImageName || fallbackImageName,
  };
}

/**
 * Completes an existing PENDING order or creates & completes a Staff-confirmed order atomically
 * so Monthly Leaderboard (!top), Customer totalSpent, Invoice ID, and Feedback all stay 100% in sync!
 */
async function finalizeOrderAndInvoice(
  prisma: PrismaClient,
  input: {
    guildId: string;
    ticketId: number;
    channelId: string;
    customer: { id: string; username: string; displayName?: string | null; avatarUrl?: string | null };
    staffId: string;
    productName: string;
    amount: number;
    existingOrder: Order | null;
  },
): Promise<{ orderCode: string; invoiceCode: string; completedAt: Date }> {
  const now = new Date();

  // If an order exists and is already PAID, reuse its existing code & invoice without double-counting!
  if (input.existingOrder && input.existingOrder.status === ORDER_STATUS.PAID) {
    const existingInv = await prisma.invoice.findUnique({ where: { orderId: input.existingOrder.id } });
    return {
      orderCode: input.existingOrder.orderCode,
      invoiceCode: existingInv?.invoiceCode || input.existingOrder.orderCode,
      completedAt: input.existingOrder.paidAt || now,
    };
  }

  // If no price >= 1000 VND was found, still issue a clean receipt reference without corrupting revenue stats
  if (!input.existingOrder && input.amount < 1000) {
    const dateCompact = formatDateCompactVN(now);
    const seq = await prisma.$transaction(async (tx) => {
      await ensureUser(tx, input.customer);
      return nextSequence(tx, `ORDER:${dateCompact}`);
    });
    const code = `AOBKM-${dateCompact}-${String(seq).padStart(4, '0')}`;
    return { orderCode: code, invoiceCode: code, completedAt: now };
  }

  let targetOrder = input.existingOrder;
  if (!targetOrder) {
    targetOrder = await createCustomPricedOrder(prisma, {
      guildId: input.guildId,
      ticketId: input.ticketId,
      channelId: input.channelId,
      customer: input.customer,
      productName: input.productName,
      price: input.amount,
      staffId: input.staffId,
      notes: 'Completed via .done command',
    });
  }

  // Atomically mark PAID, create Transaction & Invoice, and increment User spend for !top leaderboard
  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: targetOrder!.id, status: ORDER_STATUS.PENDING },
      data: {
        status: ORDER_STATUS.PAID,
        paidAt: now,
        productNameSnapshot: input.productName.slice(0, 180),
        ...(input.amount >= 1000 ? { unitPrice: input.amount, amount: input.amount } : {}),
        staffId: input.staffId,
      },
    });

    const finalOrder = await tx.order.findUniqueOrThrow({ where: { id: targetOrder!.id } });

    if (updated.count === 0) {
      const inv = await tx.invoice.findUnique({ where: { orderId: finalOrder.id } });
      return { order: finalOrder, invoiceCode: inv?.invoiceCode || finalOrder.orderCode };
    }

    await tx.transaction.create({
      data: {
        provider: 'STAFF_DONE',
        providerTxId: `DONE:${finalOrder.orderCode}:${Date.now()}`,
        orderId: finalOrder.id,
        amount: finalOrder.amount,
        transferContent: finalOrder.transferContent,
        bankName: 'Bank Transfer (Verified by Staff)',
        rawPayload: JSON.stringify({ confirmedBy: input.staffId, command: '.done' }),
        status: 'PAID',
        verifiedBy: input.staffId,
        verifiedAt: now,
      },
    });

    const dateCompact = formatDateCompactVN(now);
    const invSeq = await nextSequence(tx, `INVOICE:${dateCompact}`);
    const invoiceCode = `INV-${dateCompact}-${String(invSeq).padStart(4, '0')}`;

    await tx.invoice.create({
      data: {
        invoiceCode,
        orderId: finalOrder.id,
        userId: finalOrder.userId,
        amount: finalOrder.amount,
        paymentMethod: 'Bank Transfer',
        channelId: input.channelId,
        issuedAt: now,
      },
    });

    await tx.user.update({
      where: { discordId: finalOrder.userId },
      data: {
        totalSpent: { increment: finalOrder.amount },
        completedOrders: { increment: 1 },
      },
    });

    return { order: finalOrder, invoiceCode };
  });

  return {
    orderCode: result.order.orderCode,
    invoiceCode: result.invoiceCode,
    completedAt: now,
  };
}

/**
 * Prefix command: .done [price] [product name]
 * Strictly Staff/Admin only inside a Ticket channel:
 * 1. Reads buyer name, purchased items from ticket chat, and buyer's bank transfer screenshot.
 * 2. Finalizes the Order & Invoice in DB (counts toward !top monthly leaderboard).
 * 3. Posts a Components V2 Invoice Announcement Card (matching the screenshot layout + transfer proof image)
 *    to the configured Invoice Announcement channel/webhook + DM customer + grants Customer Role.
 * 4. Automatically hides the ticket channel from the buyer (`ViewChannel: false`) and marks ticket CLOSED.
 */
export const donePrefixCommand: PrefixCommand = {
  name: 'done',
  prefix: env.DONE_PREFIX,
  description: 'Hoàn tất đơn hàng trong Ticket: ẩn ticket khỏi khách, đọc chat + ảnh CK và gửi Hóa Đơn thông báo (Chỉ Staff/Admin)',
  async execute(message: Message, args: string[], ctx: BotContext) {
    if (!message.guild || !message.guildId) return;

    const ticket = await ctx.prisma.ticket.findUnique({
      where: { channelId: message.channelId },
      include: { members: true },
    });

    if (!ticket) {
      await message.reply('❌ Lệnh `.done` chỉ có thể sử dụng bên trong một kênh **Ticket** hợp lệ.');
      return;
    }

    const settings = await getOrCreateSettings(ctx.prisma, message.guildId);
    const catConfig = await ctx.prisma.ticketCategoryConfig.findUnique({
      where: { guildId_key: { guildId: message.guildId, key: ticket.categoryKey } },
    });

    const staffMember =
      message.member || (await message.guild.members.fetch(message.author.id).catch(() => null));

    if (!isStaffMember(staffMember, settings, catConfig?.staffRoleId)) {
      await message.reply('❌ Chỉ **Staff / Admin** có role được setup mới có quyền sử dụng lệnh `.done`.');
      return;
    }

    const channel = message.channel as TextChannel;
    const explicitArgs = parseDoneArgs(args);

    // Check latest order in this ticket
    const existingOrder = await ctx.prisma.order.findFirst({
      where: { channelId: message.channelId, status: { in: [ORDER_STATUS.PENDING, ORDER_STATUS.PAID] } },
      orderBy: { createdAt: 'desc' },
    });

    // 1. Read ticket chat history (product description + amount + buyer's transfer proof image)
    const extracted = await extractPurchaseDetailsFromChat(
      channel,
      ticket.creatorId,
      message.id,
      existingOrder,
      explicitArgs,
    );

    const customerUser = await ctx.client.users.fetch(ticket.creatorId).catch(() => null);
    const customerAvatarUrl = customerUser?.displayAvatarURL({ size: 256 }) || null;

    // 2. Finalize order & invoice in DB
    const finalized = await finalizeOrderAndInvoice(ctx.prisma, {
      guildId: message.guildId,
      ticketId: ticket.id,
      channelId: channel.id,
      customer: {
        id: ticket.creatorId,
        username: customerUser?.username || ticket.creatorId,
        displayName: customerUser?.displayName || customerUser?.username || ticket.creatorId,
        avatarUrl: customerAvatarUrl,
      },
      staffId: message.author.id,
      productName: extracted.productName,
      amount: extracted.amount,
      existingOrder,
    });

    // 3. Download transfer proof image so it attaches permanently inside the Invoice Card!
    let proofBuffer: { buffer: Buffer; filename: string; description?: string } | undefined;
    let proofCustomUrl: string | null = null;
    if (extracted.proofImageUrl) {
      const cached = await fetchCachedAttachment(extracted.proofImageUrl, 'transfer-proof');
      if (cached && Buffer.isBuffer(cached.attachment.attachment)) {
        proofBuffer = {
          buffer: cached.attachment.attachment,
          filename: cached.attachment.name || 'transfer-proof.png',
          description: `Ảnh chuyển khoản đơn ${finalized.orderCode}`,
        };
      } else {
        proofCustomUrl = extracted.proofImageUrl;
      }
    }

    const unixTs = Math.floor(finalized.completedAt.getTime() / 1000);
    const priceDisplay = extracted.amount > 0 ? `**${formatVND(extracted.amount, 'VNĐ')}**` : '**Đã xác nhận**';

    // 4. Build the exact Invoice Notification Card (Components V2, Bright Green Left Accent, Customer Avatar Thumbnail, Transfer Proof Image!)
    const invoiceCard = await buildStudioCard({
      settings,
      accentColor: 0x00e639, // Bright emerald green border matching reference screenshot
      topText: `🔔 <@${ticket.creatorId}> - Đơn hàng của bạn đã hoàn tất!`,
      title: '🧾 HÓA ĐƠN MUA HÀNG',
      subtitle: `Cảm ơn <@${ticket.creatorId}> đã mua hàng tại **${settings.storeName.toUpperCase()}**!`,
      customThumbnailUrl: customerAvatarUrl,
      includeLogo: !customerAvatarUrl,
      fields: [
        { label: '↪️ **Khách hàng**', value: `<@${ticket.creatorId}>` },
        { label: '↪️ **Sản phẩm**', value: extracted.productName },
        { label: '↪️ **Giá tiền**', value: priceDisplay },
        { label: '↪️ **Mã đơn hàng**', value: `\`${finalized.orderCode}\`` },
        { label: '↪️ **Hoàn thành lúc**', value: `<t:${unixTs}:F>` },
      ],
      imageBuffer: proofBuffer,
      customImageUrl: proofBuffer ? null : proofCustomUrl,
      footer: `${settings.storeName.toUpperCase()} | Xác nhận tự động bởi hệ thống`,
    });

    // 5. Dispatch Invoice Notification to configured Invoice Announcement Channel / Webhook
    const invoiceTarget = await resolveInvoiceAnnouncementTarget(ctx.prisma, message.guildId);
    let announcedDestination = 'trong kênh ticket';

    if (invoiceTarget) {
      try {
        const isWebhookUrl = /^https:\/\/([a-z0-9-]+\.)?discord(app)?\.com\/api\/webhooks\//i.test(invoiceTarget);
        if (isWebhookUrl) {
          const wh = new WebhookClient({ url: invoiceTarget });
          try {
            await wh.send({
              username: settings.storeName || 'AngelOfBKM STUDIO',
              avatarURL: settings.storeLogoUrl || undefined,
              withComponents: true,
              flags: MessageFlags.IsComponentsV2,
              components: invoiceCard.components,
              ...(invoiceCard.files.length > 0 ? { files: invoiceCard.files } : {}),
            });
            announcedDestination = 'kênh thông báo hóa đơn (Webhook)';
          } finally {
            wh.destroy();
          }
        } else {
          const targetCh = await ctx.client.channels.fetch(invoiceTarget).catch(() => null);
          if (targetCh && targetCh.isTextBased() && 'send' in targetCh) {
            await (targetCh as TextChannel).send(asMessagePayload(invoiceCard));
            announcedDestination = `<#${invoiceTarget}>`;
          }
        }
      } catch (err) {
        logger.warn('Failed to send .done invoice announcement to target channel', { error: String(err) });
      }
    }

    // Also send a copy to the customer's DM so they keep their invoice even after the ticket is hidden!
    if (customerUser) {
      await customerUser.send(asMessagePayload(invoiceCard)).catch(() => null);
    }

    // Automatically assign Customer Role if configured
    await assignCustomerRole(ctx.prisma, message.guild, ticket.creatorId).catch(() => null);

    // 6. Hide ticket channel from the buyer (and non-staff added members) so buyer can no longer see it!
    await channel.permissionOverwrites
      .edit(ticket.creatorId, {
        ViewChannel: false,
        SendMessages: false,
        ReadMessageHistory: false,
      })
      .catch((err) => logger.warn('Failed to hide ticket from creator on .done', { error: String(err) }));

    for (const tm of ticket.members) {
      if (tm.role === 'ADDED_MEMBER' && !tm.removedAt && tm.userId !== ticket.creatorId) {
        const addedMember = await message.guild.members.fetch(tm.userId).catch(() => null);
        if (!isStaffMember(addedMember, settings, catConfig?.staffRoleId)) {
          await channel.permissionOverwrites
            .edit(tm.userId, { ViewChannel: false, SendMessages: false })
            .catch(() => null);
        }
      }
    }

    // 7. Mark ticket CLOSED in DB and refresh control card inside ticket
    const now = new Date();
    const handlingSeconds = Math.max(1, Math.floor((now.getTime() - (ticket.claimedAt || ticket.createdAt).getTime()) / 1000));
    const closedTicket = await ctx.prisma.ticket.update({
      where: { id: ticket.id },
      data: {
        status: TICKET_STATUS.CLOSED,
        closeReason: `Hoàn tất đơn ${finalized.orderCode} (${extracted.productName}) bởi ${message.author.tag}`,
        closedById: message.author.id,
        closedAt: now,
        claimedById: ticket.claimedById || message.author.id,
      },
    });

    // Refresh inside-ticket welcome card to CLOSED accurately (never touching .qr or other messages)
    const recentMsgs = await channel.messages.fetch({ limit: 50 }).catch(() => null);
    const controlMsg = recentMsgs?.find(
      (m) => m.author.id === ctx.client.user?.id && messageHasCustomId(m, CUSTOM_IDS.TICKET_CLOSE),
    );
    if (controlMsg) {
      await refreshTicketControlMessage(controlMsg, settings, catConfig, closedTicket);
    }

    // Record staff stats & system log
    await ensureUser(ctx.prisma, {
      id: message.author.id,
      username: message.author.username,
      displayName: message.author.displayName,
    });
    await recordStaffActivity(ctx.prisma, {
      guildId: message.guildId,
      staffUserId: message.author.id,
      actionType: 'ORDER_ASSIST',
      targetId: ticket.creatorId,
      ticketId: ticket.id,
      durationSeconds: handlingSeconds,
      details: `Hoàn tất đơn ${finalized.orderCode} qua .done (${extracted.productName} - ${formatVND(extracted.amount)})`,
    });

    let doneTranscript: { attachment: import('discord.js').AttachmentBuilder; messageCount: number } | null = null;
    try {
      doneTranscript = await exportTicketTranscriptFile(ctx.prisma, closedTicket, channel);
    } catch (err) {
      logger.warn('Transcript export on .done encountered error', err);
    }

    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: message.guildId,
      category: 'TICKET_LOG',
      action: 'TICKET_DONE_HIDDEN',
      accentColor: 0x00e639,
      title: `✅ LOG HOÀN TẤT & ĐÓNG TICKET (.done) – ${ticket.ticketCode}`,
      actorId: message.author.id,
      targetId: ticket.creatorId,
      channelId: channel.id,
      description: `Ticket \`${ticket.ticketCode}\` đã hoàn tất qua \`.done\`, **ẩn khỏi người mua** <@${ticket.creatorId}> và gửi hóa đơn \`${finalized.orderCode}\` tới **${announcedDestination}**.`,
      fields: [
        { name: '🎫 Mã Ticket', value: `\`${ticket.ticketCode}\``, inline: true },
        { name: '🧾 Mã Đơn Hàng', value: `\`${finalized.orderCode}\``, inline: true },
        { name: '🛍️ Sản phẩm', value: extracted.productName, inline: false },
        { name: '💰 Giá tiền', value: priceDisplay, inline: true },
        { name: '💬 Tổng số tin nhắn', value: doneTranscript ? `${doneTranscript.messageCount} tin nhắn` : 'Không xác định', inline: true },
        { name: '🔒 Trạng thái kênh', value: 'Đã ẩn khỏi khách (còn lưu trong danh mục ẩn)', inline: true },
      ],
      files: doneTranscript ? [doneTranscript.attachment] : undefined,
    });

    // 8. If no external invoice channel was configured/reachable, send the invoice card directly into the ticket too
    if (announcedDestination === 'trong kênh ticket') {
      await channel.send(asMessagePayload(invoiceCard));
    }

    // Post Staff summary card inside the hidden ticket for Staff archive
    const staffSummaryCard = await buildStudioCard({
      settings,
      accentColor: 0x00e639,
      title: `✅ ĐÃ HOÀN TẤT TICKET – ${finalized.orderCode}`,
      description: [
        `• Đã **ẩn ticket** khỏi người mua <@${ticket.creatorId}> (chỉ còn Staff/Admin thấy kênh này).`,
        `• Đã gửi **Hóa Đơn Mua Hàng** ${proofBuffer || proofCustomUrl ? '(kèm ảnh chuyển khoản) ' : ''}tới **${announcedDestination}** và DM khách hàng.`,
        `• Đã cập nhật trạng thái đơn hàng & bảng xếp hạng \`!top\`.`,
      ].join('\n'),
      fields: [
        { label: '🛍️ **Sản phẩm**', value: extracted.productName },
        { label: '💰 **Giá tiền**', value: priceDisplay },
        { label: '🖼️ **Ảnh chuyển khoản**', value: proofBuffer || proofCustomUrl ? '✅ Đã đính kèm tự động' : '⚪ Không tìm thấy ảnh trong chat' },
      ],
      includeLogo: false,
      footer: `${settings.storeName} • Staff có thể xuất Transcript hoặc xóa ticket bất kỳ lúc nào`,
    });

    await channel.send(asMessagePayload(staffSummaryCard));
  },
};

async function resolveInvoiceAnnouncementTarget(prisma: PrismaClient, guildId: string): Promise<string | null> {
  const fromEnv = (process.env.INVOICE_CHANNEL_ID || env.INVOICE_CHANNEL_ID || '').trim();
  if (fromEnv) return fromEnv;

  const purchaseLog = await prisma.logConfig.findUnique({
    where: { guildId_category: { guildId, category: 'PURCHASE_LOG' } },
  });
  if (purchaseLog?.enabled && purchaseLog.channelId) return purchaseLog.channelId;

  const settings = await getOrCreateSettings(prisma, guildId);
  if (settings.feedbackChannelId) return settings.feedbackChannelId;

  const paymentEnv = (process.env.PAYMENT_LOG_CHANNEL_ID || env.PAYMENT_LOG_CHANNEL_ID || '').trim();
  if (paymentEnv) return paymentEnv;

  return null;
}
