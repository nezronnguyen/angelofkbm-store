import { Client } from 'discord.js';
import { ModerationRecord, PrismaClient } from '@prisma/client';
import { ensureUser, nextSequence } from '../../database/prisma';
import { LogCategoryKey } from '../../config/constants';
import { dispatchSystemLog } from '../logging/loggingService';
import { recordStaffActivity } from '../staff/staffService';
import { formatDuration } from '../../utils/time';

export type ModerationActionType =
  | 'WARN'
  | 'TIMEOUT'
  | 'UNTIMEOUT'
  | 'KICK'
  | 'BAN'
  | 'UNBAN'
  | 'CLEAR'
  | 'LOCK'
  | 'UNLOCK'
  | 'ANTISPAM_TIMEOUT'
  | 'ANTIRAID_LOCKDOWN';

export async function createModerationRecord(
  prisma: PrismaClient,
  client: Client | null,
  input: {
    guildId: string;
    targetUser: { id: string; username: string; displayName?: string | null };
    moderatorId: string;
    action: ModerationActionType;
    reason: string;
    durationSeconds?: number | null;
    channelId?: string | null;
  },
): Promise<ModerationRecord> {
  const record = await prisma.$transaction(async (tx) => {
    await ensureUser(tx, input.targetUser);
    const caseNumber = await nextSequence(tx, `MODCASE:${input.guildId}`);
    const expiresAt = input.durationSeconds
      ? new Date(Date.now() + input.durationSeconds * 1000)
      : null;

    return tx.moderationRecord.create({
      data: {
        caseNumber,
        guildId: input.guildId,
        targetUserId: input.targetUser.id,
        moderatorId: input.moderatorId,
        action: input.action,
        reason: input.reason,
        durationSeconds: input.durationSeconds ?? null,
        expiresAt,
        active: true,
      },
    });
  });

  await recordStaffActivity(prisma, {
    guildId: input.guildId,
    staffUserId: input.moderatorId,
    actionType: 'MOD_ACTION',
    targetId: input.targetUser.id,
    durationSeconds: input.durationSeconds ?? undefined,
    details: `Case #${record.caseNumber} [${input.action}] ${input.reason}`,
  });

  const logCategory: LogCategoryKey =
    input.action === 'BAN' || input.action === 'UNBAN'
      ? 'BAN_LOG'
      : input.action === 'KICK'
        ? 'KICK_LOG'
        : input.action === 'TIMEOUT' || input.action === 'UNTIMEOUT'
          ? 'TIMEOUT_LOG'
          : input.action === 'ANTISPAM_TIMEOUT' || input.action === 'ANTIRAID_LOCKDOWN'
            ? 'ANTIRAID_LOG'
            : 'ADMIN_ACTION_LOG';

  await dispatchSystemLog(prisma, client, {
    guildId: input.guildId,
    category: logCategory,
    action: `MOD_${input.action}`,
    actorId: input.moderatorId,
    targetId: input.targetUser.id,
    channelId: input.channelId || undefined,
    result: 'SUCCESS',
    description: `**Case #${record.caseNumber}** • Hành động: \`${input.action}\`\n📝 **Lý do:** ${input.reason}${
      input.durationSeconds ? `\n⏱️ **Thời lượng:** ${formatDuration(input.durationSeconds)}` : ''
    }`,
  });

  return record;
}

export async function getUserWarnings(prisma: PrismaClient, guildId: string, userId: string) {
  return prisma.moderationRecord.findMany({
    where: { guildId, targetUserId: userId, action: 'WARN', active: true },
    orderBy: { createdAt: 'desc' },
  });
}

export async function clearUserWarnings(prisma: PrismaClient, guildId: string, userId: string): Promise<number> {
  const res = await prisma.moderationRecord.updateMany({
    where: { guildId, targetUserId: userId, action: 'WARN', active: true },
    data: { active: false },
  });
  return res.count;
}
