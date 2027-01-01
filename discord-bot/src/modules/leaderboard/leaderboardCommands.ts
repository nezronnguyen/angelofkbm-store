import { Message, SlashCommandBuilder } from 'discord.js';
import { BotContext, PrefixCommand, SlashCommand } from '../../types/discord';
import { env } from '../../config/env';
import { getOrCreateSettings } from '../../services/settingsService';
import { isAdminMember } from '../../utils/permissions';
import { asEditReplyPayload, asMessagePayload, buildStudioCard } from '../../utils/componentsV2';
import { formatVND } from '../../utils/format';
import { getCurrentYearMonthVN } from '../../utils/time';
import {
  buildLeaderboardCard,
  getHistoricalMonthsSummary,
  getMonthlyLeaderboard,
  getUserSpendingSummary,
} from './leaderboardService';

/**
 * Prefix command: !top [MM/YYYY]
 * Strictly Admin-only. Guaranteed to work immediately in ANY channel.
 */
export const topPrefixCommand: PrefixCommand = {
  name: 'top',
  prefix: env.TOP_PREFIX,
  description: 'Hiển thị bảng xếp hạng Top Chi Tiêu Tháng ở mọi kênh (Chỉ Admin)',
  async execute(message: Message, args: string[], ctx: BotContext) {
    if (!message.guildId) return;

    const settings = await getOrCreateSettings(ctx.prisma, message.guildId);
    const member =
      message.member ||
      (message.guild ? await message.guild.members.fetch(message.author.id).catch(() => null) : null);

    if (!isAdminMember(member, settings)) {
      await message.reply('❌ Chỉ **Quản trị viên (Admin)** mới có quyền sử dụng lệnh `!top`.');
      return;
    }

    const current = getCurrentYearMonthVN();
    let month = current.month;
    let year = current.year;

    if (args[0]) {
      const m = args[0].trim().match(/^(\d{1,2})[\/\-](\d{4})$/);
      if (m) {
        const parsedMonth = Number(m[1]);
        const parsedYear = Number(m[2]);
        if (parsedMonth >= 1 && parsedMonth <= 12 && parsedYear >= 2020 && parsedYear <= 2100) {
          month = parsedMonth;
          year = parsedYear;
        }
      }
    }

    const board = await getMonthlyLeaderboard(ctx.prisma, message.guildId, {
      year,
      month,
      requesterId: message.author.id,
    });
    const card = await buildLeaderboardCard(settings, board);
    await message.reply(asMessagePayload(card));
  },
};

export const topMonthCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('top-month')
    .setDescription('Xem bảng xếp hạng Top 10 Chi Tiêu Tháng của AngelOfBKM Store')
    .addIntegerOption((o) => o.setName('month').setDescription('Tháng (1-12)').setMinValue(1).setMaxValue(12).setRequired(false))
    .addIntegerOption((o) => o.setName('year').setDescription('Năm (vd: 2026)').setMinValue(2020).setMaxValue(2100).setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    await interaction.deferReply();

    const current = getCurrentYearMonthVN();
    const month = interaction.options.getInteger('month') ?? current.month;
    const year = interaction.options.getInteger('year') ?? current.year;

    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const board = await getMonthlyLeaderboard(ctx.prisma, interaction.guildId, {
      year,
      month,
      requesterId: interaction.user.id,
    });

    const card = await buildLeaderboardCard(settings, board);
    await interaction.editReply(asEditReplyPayload(card));
  },
};

export const topUserCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('top-user')
    .setDescription('Xem thống kê chi tiêu và thứ hạng của một khách hàng')
    .addUserOption((o) => o.setName('user').setDescription('Khách hàng cần kiểm tra (mặc định: bạn)').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    await interaction.deferReply();

    const target = interaction.options.getUser('user') || interaction.user;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const summary = await getUserSpendingSummary(ctx.prisma, interaction.guildId, target.id);

    const recentLines =
      summary.recentOrders.length > 0
        ? summary.recentOrders
            .map((o) => `• \`${o.orderCode}\` — **${o.productNameSnapshot}** (${formatVND(o.amount, 'đ')})`)
            .join('\n')
        : '*Chưa có đơn hàng hoàn tất.*';

    const card = await buildStudioCard({
      settings,
      title: `💎 HỒ SƠ CHI TIÊU KHÁCH HÀNG – ${target.username}`,
      subtitle: `> 👤 <@${target.id}> • **${settings.storeName}**`,
      customThumbnailUrl: target.displayAvatarURL(),
      fields: [
        {
          label: `🏆 **Hạng Tháng ${summary.month}/${summary.year}**`,
          value: summary.monthlyRank ? `**TOP #${summary.monthlyRank}**` : 'Chưa xếp hạng',
        },
        {
          label: `💰 **Chi tiêu Tháng ${summary.month}**`,
          value: `**${formatVND(summary.monthlySpent, 'đ')}** (${summary.monthlyOrders} đơn)`,
        },
        {
          label: '📊 **Tổng chi tiêu tích lũy**',
          value: `**${formatVND(summary.allTimeSpent, 'đ')}** (${summary.allTimeCount} đơn)`,
        },
      ],
      description: `**🧾 Đơn hàng gần nhất:**\n${recentLines}`,
    });

    await interaction.editReply(asEditReplyPayload(card));
  },
};

export const monthlyHistoryCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('monthly-history')
    .setDescription('Xem lịch sử doanh thu và khách hàng Top 1 các tháng trước')
    .addIntegerOption((o) => o.setName('limit').setDescription('Số tháng hiển thị (1-24)').setMinValue(1).setMaxValue(24).setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    await interaction.deferReply();

    const limit = interaction.options.getInteger('limit') ?? 12;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const history = await getHistoricalMonthsSummary(ctx.prisma, interaction.guildId, limit);

    const lines =
      history.length > 0
        ? history.map((h) => {
            const topStr = h.topCustomer
              ? `🥇 **${h.topCustomer.username}** (${formatVND(h.topCustomer.totalAmount, 'đ')})`
              : 'Chưa có';
            return `📅 **Tháng ${h.month}/${h.year}** — Doanh thu: **${formatVND(h.totalRevenue, 'đ')}** (${h.orderCount} đơn)\n└ Top 1: ${topStr}`;
          })
        : ['*Chưa có dữ liệu lịch sử tháng.*'];

    const card = await buildStudioCard({
      settings,
      title: `📈 LỊCH SỬ DOANH THU HÀNG THÁNG – ${settings.storeName.toUpperCase()}`,
      description: lines.join('\n\n'),
    });

    await interaction.editReply(asEditReplyPayload(card));
  },
};

export const leaderboardSlashCommands: SlashCommand[] = [
  topMonthCommand,
  topUserCommand,
  monthlyHistoryCommand,
];
