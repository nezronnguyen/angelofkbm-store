import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { nowVN } from '../utils/time';

const execFileAsync = promisify(execFile);

export interface BackupResult {
  success: boolean;
  filePath?: string;
  sizeBytes?: number;
  method: 'sqlite-copy' | 'pg-dump' | 'mysql-dump' | 'json-export';
  error?: string;
}

export async function createDatabaseBackup(prisma: PrismaClient): Promise<BackupResult> {
  const backupDir = path.resolve(process.cwd(), 'data', 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = nowVN().format('YYYYMMDD-HHmmss');
  const dbUrl = env.DATABASE_URL;

  try {
    if (dbUrl.startsWith('file:')) {
      const relativePath = dbUrl.replace(/^file:/, '');
      const prismaDir = path.resolve(process.cwd(), 'prisma');
      const sourcePath = path.isAbsolute(relativePath)
        ? relativePath
        : path.resolve(prismaDir, relativePath);

      if (fs.existsSync(sourcePath)) {
        const targetPath = path.join(backupDir, `angelofbkm-${stamp}.db`);
        // Flush WAL if any before copying
        try {
          await prisma.$queryRawUnsafe('PRAGMA wal_checkpoint(TRUNCATE);');
        } catch {
          // Safe fallback if not WAL mode
        }
        fs.copyFileSync(sourcePath, targetPath);
        pruneBackups(backupDir, env.BACKUP_RETENTION_COUNT);
        const stat = fs.statSync(targetPath);
        logger.info('SQLite database backup created', { filePath: targetPath, sizeBytes: stat.size });
        return { success: true, filePath: targetPath, sizeBytes: stat.size, method: 'sqlite-copy' };
      }
    }

    if (dbUrl.startsWith('postgres://') || dbUrl.startsWith('postgresql://')) {
      const targetPath = path.join(backupDir, `angelofbkm-${stamp}.sql`);
      try {
        await execFileAsync('pg_dump', ['--file', targetPath, dbUrl]);
        pruneBackups(backupDir, env.BACKUP_RETENTION_COUNT);
        const stat = fs.statSync(targetPath);
        logger.info('PostgreSQL database backup created via pg_dump', { filePath: targetPath, sizeBytes: stat.size });
        return { success: true, filePath: targetPath, sizeBytes: stat.size, method: 'pg-dump' };
      } catch (pgErr) {
        logger.warn('pg_dump unavailable, falling back to JSON snapshot export', { error: String(pgErr) });
      }
    }

    if (dbUrl.startsWith('mysql://')) {
      const targetPath = path.join(backupDir, `angelofbkm-${stamp}.sql`);
      try {
        const parsed = new URL(dbUrl);
        const dbName = parsed.pathname.replace(/^\//, '');
        const xamppDump = 'C:\\xampp\\mysql\\bin\\mysqldump.exe';
        const dumpCmd = fs.existsSync(xamppDump) ? xamppDump : 'mysqldump';
        const args = [
          `-h${parsed.hostname || '127.0.0.1'}`,
          `-P${parsed.port || '3306'}`,
          `-u${decodeURIComponent(parsed.username || 'root')}`,
          ...(parsed.password ? [`-p${decodeURIComponent(parsed.password)}`] : []),
          '--result-file',
          targetPath,
          dbName,
        ];
        await execFileAsync(dumpCmd, args);
        pruneBackups(backupDir, env.BACKUP_RETENTION_COUNT);
        const stat = fs.statSync(targetPath);
        logger.info('MySQL/MariaDB database backup created via mysqldump', { filePath: targetPath, sizeBytes: stat.size });
        return { success: true, filePath: targetPath, sizeBytes: stat.size, method: 'mysql-dump' };
      } catch (myErr) {
        logger.warn('mysqldump unavailable, falling back to JSON snapshot export', { error: String(myErr) });
      }
    }

    // Universal JSON export fallback
    const targetPath = path.join(backupDir, `angelofbkm-snapshot-${stamp}.json`);
    const snapshot = {
      exportedAt: nowVN().toISOString(),
      users: await prisma.user.findMany(),
      botSettings: await prisma.botSettings.findMany(),
      ticketCategories: await prisma.ticketCategoryConfig.findMany(),
      tickets: await prisma.ticket.findMany(),
      productCategories: await prisma.productCategory.findMany(),
      products: await prisma.product.findMany(),
      orders: await prisma.order.findMany(),
      transactions: await prisma.transaction.findMany(),
      invoices: await prisma.invoice.findMany(),
      feedbacks: await prisma.feedback.findMany(),
      applications: await prisma.application.findMany(),
      staff: await prisma.staff.findMany(),
      moderationRecords: await prisma.moderationRecord.findMany(),
      logConfigs: await prisma.logConfig.findMany(),
      roleConfigs: await prisma.roleConfiguration.findMany(),
      persistentPanels: await prisma.persistentPanel.findMany(),
      embedTemplates: await prisma.embedTemplate.findMany(),
      fivemSubmissions: await prisma.fiveMSubmission.findMany(),
    };
    fs.writeFileSync(targetPath, JSON.stringify(snapshot, null, 2), 'utf8');
    pruneBackups(backupDir, env.BACKUP_RETENTION_COUNT);
    const stat = fs.statSync(targetPath);
    logger.info('Database JSON snapshot backup created', { filePath: targetPath, sizeBytes: stat.size });
    return { success: true, filePath: targetPath, sizeBytes: stat.size, method: 'json-export' };
  } catch (err) {
    logger.error('Database backup failed', err);
    return { success: false, method: 'json-export', error: err instanceof Error ? err.message : String(err) };
  }
}

function pruneBackups(backupDir: string, keepCount: number): void {
  try {
    const files = fs
      .readdirSync(backupDir)
      .filter((f) => f.startsWith('angelofbkm-') && (f.endsWith('.db') || f.endsWith('.sql') || f.endsWith('.json')))
      .map((f) => {
        const full = path.join(backupDir, f);
        return { full, mtime: fs.statSync(full).mtimeMs };
      })
      .sort((a, b) => b.mtime - a.mtime);

    for (const old of files.slice(keepCount)) {
      fs.unlinkSync(old.full);
    }
  } catch (err) {
    logger.warn('Failed to prune old backups', err);
  }
}
