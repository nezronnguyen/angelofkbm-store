import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { z } from 'zod';

// Load bot-specific .env first, then fallback to parent Website .env so ONE unified .env works!
const botEnvPath = path.resolve(process.cwd(), '.env');
const rootEnvPath = path.resolve(process.cwd(), '..', '.env');
if (fs.existsSync(botEnvPath)) dotenv.config({ path: botEnvPath });
if (fs.existsSync(rootEnvPath)) dotenv.config({ path: rootEnvPath, override: false });

/**
 * Ensures the Discord Bot uses an isolated PostgreSQL schema (`bot`) when sharing
 * the same Neon PostgreSQL `DATABASE_URL` with the Next.js Website (`public` schema).
 */
export function resolveBotDatabaseUrl(rawBotUrl?: string, rawMainUrl?: string): string {
  const explicit = (rawBotUrl || '').trim();
  const main = (rawMainUrl || '').trim();
  const candidate = explicit || main;

  if (!candidate) return '';
  if (!/^postgres(?:ql)?:\/\//i.test(candidate)) return candidate;

  try {
    const parsed = new URL(candidate);
    if (!parsed.searchParams.has('schema')) {
      parsed.searchParams.set('schema', 'bot');
    }
    return parsed.toString();
  } catch {
    return candidate.includes('?') ? `${candidate}&schema=bot` : `${candidate}?schema=bot`;
  }
}

const resolvedBotDbUrl = resolveBotDatabaseUrl(
  process.env.BOT_DATABASE_URL,
  process.env.DATABASE_URL,
);
if (resolvedBotDbUrl) {
  process.env.BOT_DATABASE_URL = resolvedBotDbUrl;
}

const siteFallback = (
  process.env.STORE_WEBSITE_URL ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.RENDER_EXTERNAL_URL ||
  'https://angelofkbm-store.vercel.app'
)
  .trim()
  .replace(/\/$/, '');

function sanitizeToken(raw?: string): string {
  return (raw || '')
    .trim()
    .replace(/^(?:DISCORD_BOT_TOKEN|DISCORD_TOKEN)\s*=\s*/i, '')
    .replace(/^["']|["']$/g, '')
    .replace(/^Bot\s+/i, '')
    .trim();
}

const normalizedProcessEnv: Record<string, string | undefined> = {
  ...process.env,
  DISCORD_TOKEN: sanitizeToken(process.env.DISCORD_TOKEN || process.env.DISCORD_BOT_TOKEN),
  DATABASE_URL: resolvedBotDbUrl || process.env.DATABASE_URL || '',
  WEBHOOK_HOST: process.env.WEBHOOK_HOST || '0.0.0.0',
  WEBHOOK_PORT: process.env.WEBHOOK_PORT || process.env.PORT || '3080',
  PUBLIC_BASE_URL:
    process.env.PUBLIC_BASE_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    `http://127.0.0.1:${process.env.WEBHOOK_PORT || process.env.PORT || '3080'}`,
  STORE_WEBSITE_URL: siteFallback,
  STORE_LOGO_URL: process.env.STORE_LOGO_URL || `${siteFallback}/branding/logo-rounded.png`,
  STORE_BANNER_URL: process.env.STORE_BANNER_URL || `${siteFallback}/branding/hero-banner.webp`,
  TICKET_BANNER_URL: process.env.TICKET_BANNER_URL || `${siteFallback}/branding/ticket-banner.png`,
  ADMIN_ROLE_ID:
    process.env.ADMIN_ROLE_ID ||
    (process.env.DISCORD_ADMIN_ROLE_IDS || '1584906430740303969').split(',')[0]?.trim() ||
    '1584906430740303969',
  STAFF_ROLE_ID:
    process.env.STAFF_ROLE_ID ||
    (process.env.DISCORD_STAFF_ROLE_IDS || '1584906430740303968').split(',')[0]?.trim() ||
    '1584906430740303968',
  ROOM_LAUNCHER_ID:
    process.env.ROOM_LAUNCHER_ID || process.env.DISCORD_ROOM_LAUNCHER_ID || '1587894041910059242',
  ROOM_SCRIPT_OTHER_ID:
    process.env.ROOM_SCRIPT_OTHER_ID ||
    process.env.DISCORD_ROOM_SCRIPT_OTHER_ID ||
    '1587893706483171519',
  ROOM_MAPS_OTHER_ID:
    process.env.ROOM_MAPS_OTHER_ID ||
    process.env.DISCORD_ROOM_MAPS_OTHER_ID ||
    '1587893843167023145',
  ROOM_UI_LAUNCHER_OTHER_ID:
    process.env.ROOM_UI_LAUNCHER_OTHER_ID ||
    process.env.DISCORD_ROOM_UI_LAUNCHER_OTHER_ID ||
    '1587894077624557870',
  ROOM_MINECRAFT_MODPACK_ID:
    process.env.ROOM_MINECRAFT_MODPACK_ID ||
    process.env.DISCORD_ROOM_MINECRAFT_MODPACK_ID ||
    '1587894365999603732',
  ROOM_CAY_THUE_ID:
    process.env.ROOM_CAY_THUE_ID || process.env.DISCORD_ROOM_CAY_THUE_ID || '1587894251948081305',
  ROOM_DISCORD_BOT_ID:
    process.env.ROOM_DISCORD_BOT_ID ||
    process.env.DISCORD_ROOM_DISCORD_BOT_ID ||
    '1587895843510296587',
  STORE_WEBSITE_API_KEY:
    process.env.STORE_WEBSITE_API_KEY || process.env.DISCORD_BOT_API_SECRET || '',
};

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  TZ: z.string().default('Asia/Ho_Chi_Minh'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),

  DISCORD_TOKEN: z.string().default(''),
  DISCORD_CLIENT_ID: z.string().default(''),
  DISCORD_GUILD_ID: z.string().default(''),
  AUTO_DEPLOY_COMMANDS: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),

  QR_PREFIX: z.string().default('.'),
  TOP_PREFIX: z.string().default('!'),
  DONE_PREFIX: z.string().default('.'),

  DATABASE_URL: z.string().default(''),

  WEBHOOK_ENABLED: z
    .string()
    .transform((v) => v !== 'false')
    .default('true'),
  WEBHOOK_HOST: z.string().default('0.0.0.0'),
  WEBHOOK_PORT: z.coerce.number().int().min(1).max(65535).default(3080),
  PUBLIC_BASE_URL: z.string().default('http://127.0.0.1:3080'),

  PAYMENT_PROVIDER: z.enum(['SEPAY', 'CASSO', 'CUSTOM']).default('SEPAY'),
  PAYMENT_API_KEY: z.string().default(''),
  PAYMENT_WEBHOOK_SECRET: z.string().default(''),
  PAYMENT_AMOUNT_TOLERANCE: z.coerce.number().int().min(0).default(0),
  PAYMENT_LOG_CHANNEL_ID: z.string().default(''),
  INVOICE_CHANNEL_ID: z.string().default(''),
  TICKET_CATEGORY_ID: z.string().default(''),
  TICKET_LOG_CHANNEL_ID: z.string().default(''),
  STAFF_ROLE_ID: z.string().default('1584906430740303968'),
  ADMIN_ROLE_ID: z.string().default('1584906430740303969'),

  SEPAY_ENV: z.enum(['sandbox', 'production']).default('production'),
  SEPAY_MERCHANT_ID: z.string().default(''),
  SEPAY_SECRET_KEY: z.string().default(''),
  SEPAY_IPN_SECRET_KEY: z.string().default(''),
  SEPAY_PAYMENT_METHOD: z.enum(['BANK_TRANSFER', 'NAPAS_BANK_TRANSFER']).default('BANK_TRANSFER'),

  BANK_NAME: z.string().default('ACB'),
  BANK_BIN: z.string().default('970416'),
  BANK_ACCOUNT_NUMBER: z.string().default(''),
  BANK_ACCOUNT_HOLDER: z.string().default('ANGELOFBKM STUDIO'),
  QR_MODE: z.enum(['EMV_LOCAL', 'VIETQR_URL']).default('EMV_LOCAL'),

  STORE_NAME: z.string().default('AngelOfBKM STUDIO'),
  BOT_NAME: z.string().default('AngelOfBKM'),
  SYSTEM_NAME: z.string().default('AngelOfBKM Management System'),
  BOT_STATUS: z.enum(['online', 'idle', 'dnd', 'invisible']).default('online'),
  BOT_ACTIVITY_TYPE: z
    .enum(['PLAYING', 'WATCHING', 'LISTENING', 'COMPETING', 'CUSTOM'])
    .default('PLAYING'),
  BOT_ACTIVITY_NAME: z.string().default('ANGELOFBKM STUDIO | SERVICES 24/24'),
  STORE_LOGO_URL: z.string().default(''),
  STORE_BANNER_URL: z.string().default(''),
  TICKET_BANNER_URL: z.string().default(''),
  INVOICE_BANNER_URL: z.string().default(''),
  FEEDBACK_BANNER_URL: z.string().default(''),
  STORE_WEBSITE_URL: z.string().default(''),
  STORE_CATALOG_CHANNEL_ID: z.string().default(''),
  STORE_WEBSITE_API_URL: z.string().default(''),
  STORE_WEBSITE_API_KEY: z.string().default(''),
  ROOM_LAUNCHER_ID: z.string().default('1587894041910059242'),
  ROOM_SCRIPT_OTHER_ID: z.string().default('1587893706483171519'),
  ROOM_MAPS_OTHER_ID: z.string().default('1587893843167023145'),
  ROOM_UI_LAUNCHER_OTHER_ID: z.string().default('1587894077624557870'),
  ROOM_MINECRAFT_MODPACK_ID: z.string().default('1587894365999603732'),
  ROOM_CAY_THUE_ID: z.string().default('1587894251948081305'),
  ROOM_DISCORD_BOT_ID: z.string().default('1587895843510296587'),

  BACKUP_ENABLED: z
    .string()
    .transform((v) => v !== 'false')
    .default('false'),
  BACKUP_INTERVAL_HOURS: z.coerce.number().int().min(1).default(12),
  BACKUP_RETENTION_COUNT: z.coerce.number().int().min(1).default(7),

  FIVEM_ENABLED: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),
  FIVEM_API_URL: z.string().default(''),
  FIVEM_API_SECRET: z.string().default(''),
});

export type EnvConfig = z.infer<typeof EnvSchema>;

export const env: EnvConfig = EnvSchema.parse(normalizedProcessEnv);

export function getSecretValues(): string[] {
  const candidates = [
    env.DISCORD_TOKEN,
    env.PAYMENT_API_KEY,
    env.PAYMENT_WEBHOOK_SECRET,
    env.SEPAY_SECRET_KEY,
    env.SEPAY_IPN_SECRET_KEY,
    env.FIVEM_API_SECRET,
    process.env.DISCORD_TOKEN,
    process.env.DISCORD_BOT_TOKEN,
    process.env.PAYMENT_API_KEY,
    process.env.PAYMENT_WEBHOOK_SECRET,
    process.env.SEPAY_SECRET_KEY,
    process.env.SEPAY_IPN_SECRET_KEY,
    process.env.FIVEM_API_SECRET,
  ].filter((s): s is string => Boolean(s && s.length >= 6));
  return [...new Set(candidates)];
}
