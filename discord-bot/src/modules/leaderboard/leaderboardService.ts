import { EmbedBuilder, MessageCreateOptions } from 'discord.js';
import { PrismaClient } from '@prisma/client';
import { ORDER_STATUS } from '../../config/constants';
import { getOrCreateSettings } from '../../services/settingsService';
import { createBrandEmbed } from '../../utils/brand';
import { asMessagePayload, buildStudioCard, StudioCardResult } from '../../utils/componentsV2';
import { formatVND, safeJsonParse } from '../../utils/format';
import { getCurrentYearMonthVN, getMonthBoundsVN } from '../../utils/time';

export interface MonthlyRankEntry {
  rank: number;
  userId: string;
  username: string;
  totalAmount: number;
  orderCount: number;
}

export interface MonthlyLeaderboardResult {
  guildId: string;
  year: number;
  month: number;
  totalRevenue: number;
  totalOrders: number;
  top10: MonthlyRankEntry[];
  allRankings: MonthlyRankEntry[];
  requesterEntry: MonthlyRankEntry | null;
}

/**
 * Computes exact monthly spending rankings strictly from PAID orders within the
 * Asia/Ho_Chi_Minh month window [start, end), excluding pending, failed, cancelled, and refunded orders.
 */
export async function getMonthlyLeaderboard(
  prisma: PrismaClient,
  guildId: string,
  options: { year?: number; month?: number; requesterId?: string } = {},
): Promise<MonthlyLeaderboardResult> {
  const current = getCurrentYearMonthVN();
  const year = options.year ?? current.year;
  const month = options.month ?? current.month;
  const { start, end } = getMonthBoundsVN(year, month);

  const paidOrders = await prisma.order.findMany({
    where: {
      guildId,
      status: ORDER_STATUS.PAID,
      paidAt: {
        gte: start,
        lt: end,
      },
    },
    include: {
      user: { select: { discordId: true, username: true, displayName: true } },
    },
  });

  const totals = new Map<string, { userId: string; username: string; totalAmount: number; orderCount: number }>();
  let totalRevenue = 0;

  for (const order of paidOrders) {
    totalRevenue += order.amount;
    const prev = totals.get(order.userId);
    if (prev) {
      prev.totalAmount += order.amount;
      prev.orderCount += 1;
    } else {
      totals.set(order.userId, {
        userId: order.userId,
        username: order.user?.username || order.userId,
        totalAmount: order.amount,
        orderCount: 1,
      });
    }
  }

  const sorted = [...totals.values()].sort((a, b) => {
    if (b.totalAmount !== a.totalAmount) return b.totalAmount - a.totalAmount;
    return b.orderCount - a.orderCount;
  });

  const allRankings: MonthlyRankEntry[] = sorted.map((item, idx) => ({
    rank: idx + 1,
    ...item,
  }));

  const requesterEntry = options.requesterId
    ? allRankings.find((r) => r.userId === options.requesterId) || null
    : null;

  return {
    guildId,
    year,
    month,
    totalRevenue,
    totalOrders: paidOrders.length,
    top10: allRankings.slice(0, 10),
    allRankings,
    requesterEntry,
  };
}

/**
 * Persists a monthly snapshot to MonthlySnapshot so historical monthly rankings are always preserved.
 */
export async function saveMonthlySnapshot(
  prisma: PrismaClient,
  guildId: string,
  year: number,
  month: number,
) {
  const board = await getMonthlyLeaderboard(prisma, guildId, { year, month });
  return prisma.monthlySnapshot.upsert({
    where: { guildId_year_month: { guildId, year, month } },
    update: {
      totalRevenue: board.totalRevenue,
      orderCount: board.totalOrders,
      rankingsJson: JSON.stringify(board.allRankings.slice(0, 50)),
      generatedAt: new Date(),
    },
    create: {
      guildId,
      year,
      month,
      totalRevenue: board.totalRevenue,
      orderCount: board.totalOrders,
      rankingsJson: JSON.stringify(board.allRankings.slice(0, 50)),
    },
  });
}

export async function getUserSpendingSummary(
  prisma: PrismaClient,
  guildId: string,
  userId: string,
) {
  const { year, month } = getCurrentYearMonthVN();
  const currentBoard = await getMonthlyLeaderboard(prisma, guildId, { year, month, requesterId: userId });

  const allPaid = await prisma.order.findMany({
    where: { guildId, userId, status: ORDER_STATUS.PAID },
    orderBy: { paidAt: 'desc' },
  });

  const allTimeSpent = allPaid.reduce((acc, o) => acc + o.amount, 0);
  const allTimeCount = allPaid.length;

  return {
    year,
    month,
    monthlyRank: currentBoard.requesterEntry?.rank ?? null,
    monthlySpent: currentBoard.requesterEntry?.totalAmount ?? 0,
    monthlyOrders: currentBoard.requesterEntry?.orderCount ?? 0,
    allTimeSpent,
    allTimeCount,
    recentOrders: allPaid.slice(0, 5),
  };
}

export async function getHistoricalMonthsSummary(prisma: PrismaClient, guildId: string, limit = 12) {
  // Ensure current and previous month snapshots are updated
  const current = getCurrentYearMonthVN();
  await saveMonthlySnapshot(prisma, guildId, current.year, current.month);

  const prevMonth = current.month === 1 ? 12 : current.month - 1;
  const prevYear = current.month === 1 ? current.year - 1 : current.year;
  const prevBoard = await getMonthlyLeaderboard(prisma, guildId, { year: prevYear, month: prevMonth });
  if (prevBoard.totalOrders > 0) {
    await saveMonthlySnapshot(prisma, guildId, prevYear, prevMonth);
  }

  const snapshots = await prisma.monthlySnapshot.findMany({
    where: { guildId },
    orderBy: [{ year: 'desc' }, { month: 'desc' }],
    take: limit,
  });

  return snapshots.map((s) => ({
    year: s.year,
    month: s.month,
    totalRevenue: s.totalRevenue,
    orderCount: s.orderCount,
    topCustomer: safeJsonParse<MonthlyRankEntry[]>(s.rankingsJson, [])[0] || null,
  }));
}

export async function buildLeaderboardCard(
  settings: Awaited<ReturnType<typeof getOrCreateSettings>>,
  board: MonthlyLeaderboardResult,
): Promise<StudioCardResult> {
  const medalFor = (rank: number): string => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return `${rank}.`;
  };

  const top3 = board.top10.slice(0, 3);
  const rest = board.top10.slice(3, 10);

  const lines: string[] = [];
  if (board.top10.length === 0) {
    lines.push('*Chưa có giao dịch thành công nào trong tháng này.*');
  } else {
    for (const entry of top3) {
      lines.push(`${medalFor(entry.rank)} **${entry.username}** — **${formatVND(entry.totalAmount, 'đ')}**`);
    }
    if (rest.length > 0) {
      lines.push('');
      for (const entry of rest) {
        lines.push(`${entry.rank}. ${entry.username} — ${formatVND(entry.totalAmount, 'đ')}`);
      }
    }
  }

  const rankText = board.requesterEntry
    ? `${board.requesterEntry.rank === 1 ? '🥇' : board.requesterEntry.rank === 2 ? '🥈' : board.requesterEntry.rank === 3 ? '🥉' : '🏅'} **Bạn đang đứng TOP ${board.requesterEntry.rank}!** (${formatVND(board.requesterEntry.totalAmount, 'đ')})`
    : 'Chưa có giao dịch thành công trong tháng này.';

  return buildStudioCard({
    settings,
    title: `🏆 TOP CHI TIÊU THÁNG – ${settings.storeName.toUpperCase()}`,
    subtitle: `> 📅 **Tháng ${board.month} năm ${board.year}** • \`Asia/Ho_Chi_Minh\``,
    description: lines.join('\n'),
    fields: [
      { label: '📊 **Tổng doanh thu Store**', value: `**${formatVND(board.totalRevenue, 'đ')}**` },
      { label: '👤 **Thứ hạng của bạn**', value: rankText },
    ],
    ansiLines: [
      `\u001b[1;34m[+] MONTH ${board.month}/${board.year}:\u001b[0m \u001b[1;32m${formatVND(board.totalRevenue, 'đ')}\u001b[0m   \u001b[1;33m[+] ORDERS:\u001b[0m \u001b[1;37m${board.totalOrders}\u001b[0m`,
    ],
    footer: `${settings.storeName} • Tháng ${board.month}/${board.year} (Asia/Ho_Chi_Minh)`,
  });
}

export async function buildLeaderboardMessage(
  settings: Awaited<ReturnType<typeof getOrCreateSettings>>,
  board: MonthlyLeaderboardResult,
): Promise<MessageCreateOptions> {
  return asMessagePayload(await buildLeaderboardCard(settings, board));
}

export function buildLeaderboardEmbed(
  settings: Awaited<ReturnType<typeof getOrCreateSettings>>,
  board: MonthlyLeaderboardResult,
): EmbedBuilder {
  const medalFor = (rank: number): string => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return `${rank}.`;
  };

  const top3 = board.top10.slice(0, 3);
  const rest = board.top10.slice(3, 10);

  const lines: string[] = [`**Tháng ${board.month} năm ${board.year}**`, ''];

  if (board.top10.length === 0) {
    lines.push('*Chưa có giao dịch thành công nào trong tháng này.*');
  } else {
    for (const entry of top3) {
      lines.push(`${medalFor(entry.rank)} **${entry.username}** — **${formatVND(entry.totalAmount, 'đ')}**`);
    }
    if (rest.length > 0) {
      lines.push('');
      for (const entry of rest) {
        lines.push(`${entry.rank}. ${entry.username} — ${formatVND(entry.totalAmount, 'đ')}`);
      }
    }
  }

  lines.push('');
  lines.push('📊 **Tổng doanh thu Store:**');
  lines.push(`**${formatVND(board.totalRevenue, 'đ')}**`);
  lines.push('');
  lines.push('👤 **Thứ hạng của bạn:**');

  if (board.requesterEntry) {
    const r = board.requesterEntry.rank;
    const prefix = r === 1 ? '🥇 ' : r === 2 ? '🥈 ' : r === 3 ? '🥉 ' : '🏅 ';
    lines.push(`${prefix}**Bạn đang đứng TOP ${r}!** (${formatVND(board.requesterEntry.totalAmount, 'đ')})`);
  } else {
    lines.push('Chưa có giao dịch thành công trong tháng này.');
  }

  return createBrandEmbed(settings, {
    colorType: 'primary',
    title: `🏆 TOP CHI TIÊU THÁNG – ${settings.storeName.toUpperCase()}`,
    description: lines.join('\n'),
    includeThumbnail: true,
    footerText: `${settings.storeName} • Tháng ${board.month}/${board.year} (Asia/Ho_Chi_Minh)`,
  });
}
