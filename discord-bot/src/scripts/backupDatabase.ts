import 'dotenv/config';
import { disconnectPrisma, getPrisma } from '../database/prisma';
import { createDatabaseBackup } from '../database/backup';
import { logger } from '../utils/logger';

async function main() {
  const prisma = getPrisma();
  await prisma.$connect();
  const result = await createDatabaseBackup(prisma);
  if (result.success) {
    logger.info('✅ Manual backup succeeded', result);
  } else {
    logger.error('❌ Manual backup failed', result);
    process.exitCode = 1;
  }
  await disconnectPrisma();
}

main().catch((err) => {
  logger.error('Backup script crashed', err);
  process.exit(1);
});
