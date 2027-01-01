import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

const botDir = path.resolve(import.meta.dirname, '..');
const rootEnv = path.resolve(botDir, '..', '.env');
const botEnv = path.resolve(botDir, '.env');
if (fs.existsSync(botEnv)) dotenv.config({ path: botEnv });
if (fs.existsSync(rootEnv)) dotenv.config({ path: rootEnv, override: false });

function resolveBotDbUrl() {
  const candidate = (process.env.BOT_DATABASE_URL || process.env.DATABASE_URL || '').trim();
  if (!candidate || !/^postgres(?:ql)?:\/\//i.test(candidate)) return '';
  try {
    const u = new URL(candidate);
    if (!u.searchParams.has('schema')) u.searchParams.set('schema', 'bot');
    return u.toString();
  } catch {
    return candidate.includes('?') ? `${candidate}&schema=bot` : `${candidate}?schema=bot`;
  }
}

const botDbUrl = resolveBotDbUrl();
if (!botDbUrl) {
  console.log('[Bot DB Sync] No PostgreSQL DATABASE_URL/BOT_DATABASE_URL found; skipping db push.');
  process.exit(0);
}

console.log('[Bot DB Sync] Pushing Prisma schema into Neon PostgreSQL (schema=bot)...');
execSync('npx prisma db push --skip-generate', {
  cwd: botDir,
  stdio: 'inherit',
  env: {
    ...process.env,
    BOT_DATABASE_URL: botDbUrl,
  },
});
console.log('[Bot DB Sync] ✅ PostgreSQL bot schema is in sync.');
