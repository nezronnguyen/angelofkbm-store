import { Prisma, PrismaClient, User as PrismaUser } from '@prisma/client';
import { logger } from '../utils/logger';

let prismaInstance: PrismaClient | null = null;

export function getPrisma(): PrismaClient {
  if (!prismaInstance) {
    prismaInstance = new PrismaClient({
      log: [
        { emit: 'event', level: 'error' },
        { emit: 'event', level: 'warn' },
      ],
    });

    prismaInstance.$on('error' as never, (e: { message?: string }) => {
      logger.error('Prisma error', { message: e?.message || String(e) });
    });

    prismaInstance.$on('warn' as never, (e: { message?: string }) => {
      logger.warn('Prisma warning', { message: e?.message || String(e) });
    });
  }
  return prismaInstance;
}

export function setPrismaClient(client: PrismaClient): void {
  prismaInstance = client;
}

export async function disconnectPrisma(): Promise<void> {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = null;
  }
}

export type DbClient = PrismaClient | Prisma.TransactionClient;

export async function ensureUser(
  db: DbClient,
  user: { id: string; username: string; displayName?: string | null; avatarUrl?: string | null },
): Promise<PrismaUser> {
  return db.user.upsert({
    where: { discordId: user.id },
    update: {
      username: user.username,
      displayName: user.displayName ?? undefined,
      avatarUrl: user.avatarUrl ?? undefined,
    },
    create: {
      discordId: user.id,
      username: user.username,
      displayName: user.displayName ?? user.username,
      avatarUrl: user.avatarUrl ?? null,
    },
  });
}

/**
 * Atomically increments and returns the next sequence number for a given key.
 * Must be called inside a Prisma transaction when combined with record creation.
 */
export async function nextSequence(db: DbClient, key: string): Promise<number> {
  const row = await db.sequenceCounter.upsert({
    where: { key },
    update: { value: { increment: 1 } },
    create: { key, value: 1 },
  });
  return row.value;
}
