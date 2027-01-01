import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonInteraction,
  ButtonStyle,
  MessageCreateOptions,
  MessageFlags,
  ModalBuilder,
  ModalSubmitInteraction,
  TextChannel,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';
import { Feedback, PrismaClient } from '@prisma/client';
import { CUSTOM_IDS, ORDER_STATUS } from '../../config/constants';
import { ensureUser } from '../../database/prisma';
import { getOrCreateSettings } from '../../services/settingsService';
import { registerPanelBuilder } from '../../services/panelService';
import { createBrandEmbed } from '../../utils/brand';
import { asMessagePayload, buildStudioCard } from '../../utils/componentsV2';
import { renderStars } from '../../utils/format';
import { dispatchSystemLog } from '../logging/loggingService';
import { recordStaffActivity } from '../staff/staffService';
import { BotContext } from '../../types/discord';

export async function buildFeedbackPanelPayload(
  prisma: PrismaClient,
  guildId: string,
): Promise<MessageCreateOptions> {
  const settings = await getOrCreateSettings(prisma, guildId);

  const button = new ButtonBuilder()
    .setCustomId(CUSTOM_IDS.FEEDBACK_OPEN_MODAL)
    .setLabel('⭐ SUBMIT FEEDBACK')
    .setStyle(ButtonStyle.Success);

  const card = await buildStudioCard({
    settings,
    title: `🌟 ${settings.storeName.toUpperCase()} – FEEDBACK`,
    subtitle: '> 💝 **Cảm ơn bạn đã tin tưởng và ủng hộ!**',
    description: [
      'Chúng tôi luôn trân trọng mọi đánh giá từ khách hàng.',
      'Hãy chia sẻ trải nghiệm mua hàng của bạn bằng nút bên dưới.',
    ].join('\n'),
    ansiLines: [
      '\u001b[1;32m[+] VERIFIED ONLY:\u001b[0m \u001b[1;37mChỉ khách có đơn đã thanh toán mới gửi đánh giá\u001b[0m',
    ],
    bannerType: 'feedback',
    actionRows: [new ActionRowBuilder<ButtonBuilder>().addComponents(button)],
    footer: `${settings.storeName} • Verified Customer Feedback`,
  });

  return asMessagePayload(card);
}

export function registerFeedbackPanel(): void {
  registerPanelBuilder('FEEDBACK', async (prisma, guildId) => buildFeedbackPanelPayload(prisma, guildId));
}

export interface SubmitFeedbackInput {
  guildId: string;
  user: { id: string; username: string; displayName?: string | null; avatarUrl?: string | null };
  orderCode: string;
  productNameInput: string;
  ratingRaw: string;
  content: string;
}

/**
 * Pure validated feedback submission service (enforces verified PAID order,
 * exact order ownership, rating 1-5, and duplicate feedback prevention).
 */
export async function submitVerifiedFeedback(
  prisma: PrismaClient,
  input: SubmitFeedbackInput,
): Promise<{ feedback: Feedback; orderCode: string; productName: string }> {
  const rating = Number(input.ratingRaw.trim());
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error('Điểm đánh giá (Rating) phải là số nguyên từ 1 đến 5.');
  }

  const content = input.content.trim();
  if (content.length < 3 || content.length > 1000) {
    throw new Error('Nội dung đánh giá phải từ 3 đến 1000 ký tự.');
  }

  const normalizedOrderCode = input.orderCode.trim().toUpperCase();
  const order = await prisma.order.findUnique({
    where: { orderCode: normalizedOrderCode },
    include: { feedback: true, ticket: true },
  });

  if (!order) {
    throw new Error(`Không tìm thấy đơn hàng với mã \`${normalizedOrderCode}\`. Vui lòng kiểm tra lại mã đơn trong hóa đơn.`);
  }

  if (order.status !== ORDER_STATUS.PAID) {
    throw new Error(`Đơn hàng \`${order.orderCode}\` chưa hoàn tất thanh toán (Trạng thái hiện tại: \`${order.status}\`). Chỉ đơn hàng đã thanh toán mới được đánh giá.`);
  }

  if (order.userId !== input.user.id) {
    throw new Error(`Bạn không phải là chủ sở hữu của đơn hàng \`${order.orderCode}\`.`);
  }

  if (order.feedback) {
    throw new Error(`Đơn hàng \`${order.orderCode}\` đã được gửi đánh giá trước đó. Mỗi đơn hàng chỉ được đánh giá 1 lần.`);
  }

  const staffId = order.staffId || order.ticket?.claimedById || null;
  const resolvedProductName = order.productNameSnapshot || input.productNameInput.trim();

  const feedback = await prisma.$transaction(async (tx) => {
    await ensureUser(tx, input.user);
    return tx.feedback.create({
      data: {
        orderId: order.id,
        userId: input.user.id,
        productId: order.productId,
        productName: resolvedProductName,
        staffId,
        rating,
        content,
        status: 'APPROVED',
      },
    });
  });

  if (staffId) {
    await recordStaffActivity(prisma, {
      guildId: order.guildId,
      staffUserId: staffId,
      actionType: 'FEEDBACK_RECEIVED',
      targetId: input.user.id,
      orderId: order.id,
      details: `Nhận đánh giá ${rating}/5 cho đơn ${order.orderCode}: ${content.slice(0, 120)}`,
    });
  }

  return { feedback, orderCode: order.orderCode, productName: resolvedProductName };
}

export function buildVerifiedFeedbackEmbed(
  settings: Awaited<ReturnType<typeof getOrCreateSettings>>,
  params: { userId: string; productName: string; rating: number; content: string; orderCode: string; avatarUrl?: string | null },
) {
  const embed = createBrandEmbed(settings, {
    colorType: 'success',
    title: '💚 LEGIT PURCHASE',
    description: [
      `👤 **Customer:** <@${params.userId}>`,
      '',
      `🛍️ **Product:** ${params.productName}`,
      '',
      `⭐ **Rating:** ${params.rating}/5 (${renderStars(params.rating)})`,
      '',
      `💬 **Feedback:** ${params.content}`,
      '',
      `🧾 **Order:** \`${params.orderCode}\``,
    ].join('\n'),
    includeThumbnail: false,
    footerText: `${settings.storeName} • Verified Purchase Feedback`,
  });

  if (params.avatarUrl) {
    embed.setThumbnail(params.avatarUrl);
  }
  return embed;
}

export async function handleFeedbackButtonInteraction(
  interaction: ButtonInteraction,
  _ctx: BotContext,
): Promise<boolean> {
  if (interaction.customId !== CUSTOM_IDS.FEEDBACK_OPEN_MODAL) return false;

  const modal = new ModalBuilder()
    .setCustomId(CUSTOM_IDS.FEEDBACK_SUBMIT_MODAL)
    .setTitle('⭐ Đánh Giá – AngelOfBKM Store');

  const productInput = new TextInputBuilder()
    .setCustomId('fb_product')
    .setLabel('Sản phẩm đã mua / Product')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('VD: FiveM Script / Rockstar License')
    .setRequired(true)
    .setMaxLength(100);

  const ratingInput = new TextInputBuilder()
    .setCustomId('fb_rating')
    .setLabel('Đánh giá từ 1 đến 5 / Rating (1-5)')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('5')
    .setRequired(true)
    .setMaxLength(2);

  const contentInput = new TextInputBuilder()
    .setCustomId('fb_content')
    .setLabel('Nội dung đánh giá / Feedback Content')
    .setStyle(TextInputStyle.Paragraph)
    .setPlaceholder('VD: +legit giao hàng cực nhanh, hỗ trợ nhiệt tình!')
    .setRequired(true)
    .setMaxLength(1000);

  const orderIdInput = new TextInputBuilder()
    .setCustomId('fb_order_id')
    .setLabel('Mã đơn hàng / Order ID')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('VD: AOBKM-20261230-0001')
    .setRequired(true)
    .setMaxLength(40);

  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(productInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(ratingInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(contentInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(orderIdInput),
  );

  await interaction.showModal(modal);
  return true;
}

export async function handleFeedbackModalSubmit(
  interaction: ModalSubmitInteraction,
  ctx: BotContext,
): Promise<boolean> {
  if (interaction.customId !== CUSTOM_IDS.FEEDBACK_SUBMIT_MODAL) return false;
  if (!interaction.guildId) return true;

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  try {
    const { feedback, orderCode, productName } = await submitVerifiedFeedback(ctx.prisma, {
      guildId: interaction.guildId,
      user: {
        id: interaction.user.id,
        username: interaction.user.username,
        displayName: interaction.user.displayName,
        avatarUrl: interaction.user.displayAvatarURL(),
      },
      productNameInput: interaction.fields.getTextInputValue('fb_product'),
      ratingRaw: interaction.fields.getTextInputValue('fb_rating'),
      content: interaction.fields.getTextInputValue('fb_content'),
      orderCode: interaction.fields.getTextInputValue('fb_order_id'),
    });

    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const fbCard = await buildStudioCard({
      settings,
      title: '💚 LEGIT PURCHASE',
      subtitle: `> ⭐ **${feedback.rating}/5** (${renderStars(feedback.rating)})`,
      customThumbnailUrl: interaction.user.displayAvatarURL(),
      fields: [
        { label: '👤 **Customer**', value: `<@${interaction.user.id}>` },
        { label: '🛍️ **Product**', value: `**${productName}**` },
        { label: '💬 **Feedback**', value: feedback.content },
        { label: '🧾 **Order**', value: `\`${orderCode}\`` },
      ],
      footer: `${settings.storeName} • Verified Purchase Feedback`,
    });

    const targetChannelId = settings.feedbackChannelId || interaction.channelId;
    if (targetChannelId) {
      const ch = await ctx.client.channels.fetch(targetChannelId).catch(() => null);
      if (ch && ch.isTextBased() && 'send' in ch) {
        const sent = await (ch as TextChannel).send(asMessagePayload(fbCard));
        await ctx.prisma.feedback.update({
          where: { id: feedback.id },
          data: { messageId: sent.id, channelId: targetChannelId },
        });
      }
    }

    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      category: 'FEEDBACK_LOG',
      action: 'FEEDBACK_SUBMITTED',
      actorId: interaction.user.id,
      channelId: targetChannelId || undefined,
      description: `<@${interaction.user.id}> đã đánh giá **${feedback.rating}/5** cho sản phẩm **${productName}** (\`${orderCode}\`).`,
      fields: [{ name: '💬 Nội dung', value: feedback.content, inline: false }],
    });

    await interaction.editReply({
      content: `✅ Cảm ơn bạn đã gửi đánh giá cho đơn hàng \`${orderCode}\`! Đánh giá của bạn đã được xác thực và hiển thị.`,
    });
  } catch (err) {
    await interaction.editReply({
      content: `❌ ${err instanceof Error ? err.message : String(err)}`,
    });
  }

  return true;
}
