import { PrismaClient, Staff } from '@prisma/client';
import { ensureUser } from '../../database/prisma';
import { logger } from '../../utils/logger';

export interface StaffActivityInput {
  guildId: string;
  staffUserId: string;
  actionType:
    | 'TICKET_CLAIM'
    | 'TICKET_CLOSE'
    | 'TICKET_REOPEN'
    | 'ORDER_ASSIST'
    | 'APP_REVIEW'
    | 'MOD_ACTION'
    | 'FEEDBACK_RECEIVED'
    | 'STAFF_ADD'
    | 'STAFF_REMOVE';
  targetId?: string;
  ticketId?: number;
  orderId?: number;
  durationSeconds?: number;
  details?: string;
}

export interface StaffMetrics {
  userId: string;
  username: string;
  roleTitle: string;
  isActive: boolean;
  ticketsHandled: number;
  ticketsCompleted: number;
  avgHandlingSeconds: number;
  assistedPurchases: number;
  assistedRevenue: number;
  feedbackCount: number;
  averageRating: number | null;
  totalActivities: number;
}

export async function recordStaffActivity(prisma: PrismaClient, input: StaffActivityInput): Promise<void> {
  try {
    await prisma.user.upsert({
      where: { discordId: input.staffUserId },
      update: {},
      create: { discordId: input.staffUserId, username: input.staffUserId },
    });

    await prisma.staffActivity.create({
      data: {
        guildId: input.guildId,
        staffUserId: input.staffUserId,
        actionType: input.actionType,
        targetId: input.targetId || null,
        ticketId: input.ticketId ?? null,
        orderId: input.orderId ?? null,
        durationSeconds: input.durationSeconds ?? null,
        details: input.details || null,
      },
    });
  } catch (err) {
    logger.warn('Failed to record staff activity', { actionType: input.actionType, error: String(err) });
  }
}

export async function addStaffMember(
  prisma: PrismaClient,
  input: {
    guildId: string;
    user: { id: string; username: string; displayName?: string | null; avatarUrl?: string | null };
    roleTitle: string;
    discordRoleId?: string | null;
    addedById: string;
  },
): Promise<Staff> {
  const staff = await prisma.$transaction(async (tx) => {
    await ensureUser(tx, input.user);
    return tx.staff.upsert({
      where: { guildId_userId: { guildId: input.guildId, userId: input.user.id } },
      update: {
        roleTitle: input.roleTitle.trim(),
        discordRoleId: input.discordRoleId ?? undefined,
        isActive: true,
        removedAt: null,
        addedById: input.addedById,
      },
      create: {
        guildId: input.guildId,
        userId: input.user.id,
        roleTitle: input.roleTitle.trim(),
        discordRoleId: input.discordRoleId ?? null,
        isActive: true,
        addedById: input.addedById,
      },
    });
  });

  await recordStaffActivity(prisma, {
    guildId: input.guildId,
    staffUserId: input.addedById,
    actionType: 'STAFF_ADD',
    targetId: input.user.id,
    details: `Thêm nhân sự ${input.user.username} với vị trí ${input.roleTitle}`,
  });

  return staff;
}

export async function removeStaffMember(
  prisma: PrismaClient,
  guildId: string,
  userId: string,
  removedById: string,
): Promise<Staff> {
  const existing = await prisma.staff.findUnique({ where: { guildId_userId: { guildId, userId } } });
  if (!existing || !existing.isActive) {
    throw new Error('Người dùng này hiện không có trong danh sách nhân sự đang hoạt động.');
  }

  const updated = await prisma.staff.update({
    where: { id: existing.id },
    data: { isActive: false, removedAt: new Date() },
  });

  await recordStaffActivity(prisma, {
    guildId,
    staffUserId: removedById,
    actionType: 'STAFF_REMOVE',
    targetId: userId,
    details: `Gỡ nhân sự ${userId} khỏi vị trí ${existing.roleTitle}`,
  });

  return updated;
}

export async function getStaffMetrics(
  prisma: PrismaClient,
  guildId: string,
  userId: string,
): Promise<StaffMetrics> {
  const staffRecord = await prisma.staff.findUnique({
    where: { guildId_userId: { guildId, userId } },
    include: { user: true },
  });
  const userRecord = staffRecord?.user || (await prisma.user.findUnique({ where: { discordId: userId } }));

  const [claimedTickets, closedTickets, assistedOrders, feedbacks, activities] = await Promise.all([
    prisma.ticket.count({ where: { guildId, claimedById: userId } }),
    prisma.ticket.findMany({
      where: {
        guildId,
        status: { in: ['CLOSED', 'DELETED'] },
        OR: [{ claimedById: userId }, { closedById: userId }],
      },
      select: { createdAt: true, claimedAt: true, closedAt: true },
    }),
    prisma.order.findMany({
      where: {
        guildId,
        status: 'PAID',
        OR: [{ staffId: userId }, { ticket: { claimedById: userId } }],
      },
      select: { amount: true },
    }),
    prisma.feedback.findMany({
      where: { staffId: userId, status: 'APPROVED' },
      select: { rating: true },
    }),
    prisma.staffActivity.count({ where: { guildId, staffUserId: userId } }),
  ]);

  let totalHandlingSeconds = 0;
  let validDurations = 0;
  for (const t of closedTickets) {
    if (t.closedAt) {
      const start = t.claimedAt || t.createdAt;
      const diff = Math.max(0, Math.floor((t.closedAt.getTime() - start.getTime()) / 1000));
      totalHandlingSeconds += diff;
      validDurations += 1;
    }
  }

  const avgHandlingSeconds = validDurations > 0 ? Math.round(totalHandlingSeconds / validDurations) : 0;
  const assistedRevenue = assistedOrders.reduce((sum, o) => sum + o.amount, 0);
  const averageRating =
    feedbacks.length > 0
      ? Number((feedbacks.reduce((s, f) => s + f.rating, 0) / feedbacks.length).toFixed(2))
      : null;

  return {
    userId,
    username: userRecord?.username || userId,
    roleTitle: staffRecord?.roleTitle || 'Staff Member',
    isActive: staffRecord?.isActive ?? false,
    ticketsHandled: claimedTickets,
    ticketsCompleted: closedTickets.length,
    avgHandlingSeconds,
    assistedPurchases: assistedOrders.length,
    assistedRevenue,
    feedbackCount: feedbacks.length,
    averageRating,
    totalActivities: activities,
  };
}

export async function listActiveStaffWithStats(prisma: PrismaClient, guildId: string): Promise<StaffMetrics[]> {
  const list = await prisma.staff.findMany({
    where: { guildId, isActive: true },
    orderBy: { addedAt: 'asc' },
  });

  const results: StaffMetrics[] = [];
  for (const item of list) {
    results.push(await getStaffMetrics(prisma, guildId, item.userId));
  }
  return results;
}

export async function getStaffHistory(prisma: PrismaClient, guildId: string, userId?: string, limit = 15) {
  return prisma.staffActivity.findMany({
    where: {
      guildId,
      ...(userId ? { staffUserId: userId } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: { staff: { select: { username: true } } },
  });
}
