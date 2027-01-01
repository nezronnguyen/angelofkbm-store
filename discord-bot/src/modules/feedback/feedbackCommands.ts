import { GuildMember, MessageFlags, SlashCommandBuilder, TextChannel } from 'discord.js';
import { SlashCommand } from '../../types/discord';
import { getOrCreateSettings } from '../../services/settingsService';
import { isAdminMember } from '../../utils/permissions';
import { createBrandEmbed } from '../../utils/brand';
import { dispatchSystemLog } from '../logging/loggingService';

export const feedbackModerateCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('feedback-moderate')
    .setDescription('Kiểm duyệt đánh giá khách hàng (Admin)')
    .addSubcommand((s) =>
      s
        .setName('list')
        .setDescription('Xem các đánh giá gần nhất')
        .addIntegerOption((o) => o.setName('limit').setDescription('Số lượng (1-20)').setMinValue(1).setMaxValue(20)),
    )
    .addSubcommand((s) =>
      s
        .setName('action')
        .setDescription('Ẩn, xóa hoặc khôi phục một đánh giá theo ID')
        .addIntegerOption((o) => o.setName('feedback_id').setDescription('ID đánh giá').setRequired(true))
        .addStringOption((o) =>
          o
            .setName('status')
            .setDescription('Trạng thái mới')
            .setRequired(true)
            .addChoices(
              { name: 'APPROVED (Hiển thị)', value: 'APPROVED' },
              { name: 'HIDDEN (Ẩn)', value: 'HIDDEN' },
              { name: 'DELETED (Xóa tin nhắn)', value: 'DELETED' },
            ),
        )
        .addStringOption((o) => o.setName('note').setDescription('Lý do kiểm duyệt').setRequired(false)),
    ),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isAdminMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Quản trị viên mới có thể kiểm duyệt đánh giá.', flags: MessageFlags.Ephemeral });
      return;
    }

    const sub = interaction.options.getSubcommand();
    if (sub === 'list') {
      const limit = interaction.options.getInteger('limit') ?? 10;
      const items = await ctx.prisma.feedback.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: { order: { select: { orderCode: true } } },
      });

      const lines = items.map(
        (f) =>
          `**#${f.id}** [${f.status}] ⭐${f.rating}/5 • <@${f.userId}> • **${f.productName}** (\`${f.order.orderCode}\`)\n└ ${f.content.slice(0, 120)}`,
      );

      const embed = createBrandEmbed(settings, {
        title: '🛡️ KIỂM DUYỆT ĐÁNH GIÁ KHÁCH HÀNG',
        description: lines.join('\n\n') || '*Chưa có đánh giá nào.*',
      });
      await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
      return;
    }

    const feedbackId = interaction.options.getInteger('feedback_id', true);
    const status = interaction.options.getString('status', true);
    const note = interaction.options.getString('note') || 'Admin moderation';

    const fb = await ctx.prisma.feedback.findUnique({ where: { id: feedbackId } });
    if (!fb) {
      await interaction.reply({ content: `❌ Không tìm thấy đánh giá #${feedbackId}.`, flags: MessageFlags.Ephemeral });
      return;
    }

    if ((status === 'HIDDEN' || status === 'DELETED') && fb.channelId && fb.messageId) {
      const ch = await ctx.client.channels.fetch(fb.channelId).catch(() => null);
      if (ch && ch.isTextBased()) {
        const msg = await (ch as TextChannel).messages.fetch(fb.messageId).catch(() => null);
        if (msg) await msg.delete().catch(() => null);
      }
    }

    await ctx.prisma.feedback.update({
      where: { id: feedbackId },
      data: { status, moderatedBy: interaction.user.id, moderationNote: note },
    });

    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      category: 'FEEDBACK_LOG',
      action: `FEEDBACK_${status}`,
      actorId: interaction.user.id,
      targetId: fb.userId,
      description: `Admin đã chuyển trạng thái đánh giá #${feedbackId} sang **${status}**. Lý do: ${note}`,
    });

    await interaction.reply({
      content: `✅ Đã cập nhật đánh giá **#${feedbackId}** sang trạng thái **${status}**.`,
      flags: MessageFlags.Ephemeral,
    });
  },
};

export const feedbackCommands: SlashCommand[] = [feedbackModerateCommand];
