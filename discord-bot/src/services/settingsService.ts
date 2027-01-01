import { BotSettings, PrismaClient, TicketCategoryConfig } from '@prisma/client';
import {
  DEFAULT_PRODUCT_CATEGORIES,
  DEFAULT_RECRUITMENT_POSITIONS,
  DEFAULT_TICKET_CATEGORIES,
  LOG_CATEGORIES,
  LogCategoryKey,
} from '../config/constants';
import { env } from '../config/env';
import { safeJsonParse } from '../utils/format';

export interface AntiSpamConfig {
  enabled: boolean;
  maxMessagesPerWindow: number;
  windowSeconds: number;
  maxDuplicates: number;
  maxMentions: number;
  maxLinks: number;
  timeoutMinutes: number;
  exemptRoleIds: string[];
}

export interface AntiRaidConfig {
  enabled: boolean;
  joinThreshold: number;
  joinWindowSeconds: number;
  minAccountAgeHours: number;
  quarantineRoleId: string | null;
  autoLockdown: boolean;
  lockdownActive: boolean;
  exemptRoleIds: string[];
}

export interface FiveMConfig {
  reviewChannelId: string | null;
  announcementChannelId: string | null;
  whitelistRoleId: string | null;
  lspdRoleId: string | null;
  emsRoleId: string | null;
  staffRoleId: string | null;
  apiUrl: string | null;
}

export const DEFAULT_ANTISPAM_CONFIG: AntiSpamConfig = {
  enabled: true,
  maxMessagesPerWindow: 6,
  windowSeconds: 6,
  maxDuplicates: 3,
  maxMentions: 5,
  maxLinks: 3,
  timeoutMinutes: 10,
  exemptRoleIds: [],
};

export const DEFAULT_ANTIRAID_CONFIG: AntiRaidConfig = {
  enabled: true,
  joinThreshold: 8,
  joinWindowSeconds: 15,
  minAccountAgeHours: 24,
  quarantineRoleId: null,
  autoLockdown: false,
  lockdownActive: false,
  exemptRoleIds: [],
};

export const DEFAULT_FIVEM_CONFIG: FiveMConfig = {
  reviewChannelId: null,
  announcementChannelId: null,
  whitelistRoleId: null,
  lspdRoleId: null,
  emsRoleId: null,
  staffRoleId: null,
  apiUrl: env.FIVEM_API_URL || null,
};

const LEGACY_PRODUCT_CATEGORY_SLUGS = [
  'fivem-scripts',
  'fivem-maps',
  'fivem-vehicles',
  'fivem-launchers',
  'fivem-source-code',
  'game-licenses',
  'software',
  'custom-services',
  'other-digital-products',
];

export async function ensureProductCategories(prisma: PrismaClient): Promise<void> {
  // Always ensure the 6 AngelOfBKM Studio Gian Hàng storefront categories exist & are enabled
  for (const cat of DEFAULT_PRODUCT_CATEGORIES) {
    await prisma.productCategory.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        sortOrder: cat.sortOrder,
        enabled: true,
      },
      create: {
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
        sortOrder: cat.sortOrder,
        enabled: true,
      },
    });
  }

  // Hide legacy generic categories that have no active public products so Ticket dropdowns stay clean
  for (const legacySlug of LEGACY_PRODUCT_CATEGORY_SLUGS) {
    const existing = await prisma.productCategory.findUnique({
      where: { slug: legacySlug },
      include: { products: { where: { isAvailable: true }, select: { id: true } } },
    });
    if (existing && existing.enabled && existing.products.length === 0) {
      await prisma.productCategory.update({
        where: { id: existing.id },
        data: { enabled: false },
      });
    }
  }
}

export async function getOrCreateSettings(prisma: PrismaClient, guildId: string): Promise<BotSettings> {
  const existing = await prisma.botSettings.findUnique({ where: { guildId } });
  if (existing) {
    const syncData: Partial<BotSettings> = {};
    if (!existing.storeLogoUrl && env.STORE_LOGO_URL) syncData.storeLogoUrl = env.STORE_LOGO_URL;
    if (!existing.storeBannerUrl && env.STORE_BANNER_URL) syncData.storeBannerUrl = env.STORE_BANNER_URL;
    if (!existing.ticketBannerUrl && env.TICKET_BANNER_URL) syncData.ticketBannerUrl = env.TICKET_BANNER_URL;
    if (!existing.invoiceBannerUrl && env.INVOICE_BANNER_URL) syncData.invoiceBannerUrl = env.INVOICE_BANNER_URL;
    if (!existing.feedbackBannerUrl && env.FEEDBACK_BANNER_URL) syncData.feedbackBannerUrl = env.FEEDBACK_BANNER_URL;
    if ((!existing.bankAccountNumber || existing.bankAccountNumber === '0123456789') && env.BANK_ACCOUNT_NUMBER && env.BANK_ACCOUNT_NUMBER !== '0123456789') {
      syncData.bankAccountNumber = env.BANK_ACCOUNT_NUMBER;
    }
    if (existing.bankName === 'MB Bank' && env.BANK_NAME && env.BANK_NAME !== 'MB Bank') {
      syncData.bankName = env.BANK_NAME;
    }
    if (existing.bankBin === '970422' && env.BANK_BIN && env.BANK_BIN !== '970422') {
      syncData.bankBin = env.BANK_BIN;
    }
    if (existing.bankAccountHolder === 'ANGELOFBKM STORE' && env.BANK_ACCOUNT_HOLDER && env.BANK_ACCOUNT_HOLDER !== 'ANGELOFBKM STORE') {
      syncData.bankAccountHolder = env.BANK_ACCOUNT_HOLDER;
    }
    if (existing.storeName === 'AngelOfBKM Store' && env.STORE_NAME && env.STORE_NAME !== 'AngelOfBKM Store') {
      syncData.storeName = env.STORE_NAME;
    }

    const parseEnvRoleIds = (raw?: string): string[] =>
      (raw || '')
        .split(/[\s,;]+/)
        .map((s) => s.trim())
        .filter((s) => /^\d{17,20}$/.test(s));

    const envStaffRoles = parseEnvRoleIds(process.env.STAFF_ROLE_ID || env.STAFF_ROLE_ID);
    if (envStaffRoles.length > 0) {
      const currentStaff = safeJsonParse<string[]>(existing.staffRoleIdsJson, []).filter((id) => /^\d{17,20}$/.test(id));
      const mergedStaff = [...new Set([...currentStaff, ...envStaffRoles])];
      if (JSON.stringify(mergedStaff) !== existing.staffRoleIdsJson) {
        syncData.staffRoleIdsJson = JSON.stringify(mergedStaff);
      }
      if (!existing.defaultStaffRoleId) {
        syncData.defaultStaffRoleId = envStaffRoles[0];
      }
    }

    const envAdminRoles = parseEnvRoleIds(process.env.ADMIN_ROLE_ID || env.ADMIN_ROLE_ID);
    if (envAdminRoles.length > 0) {
      const currentAdmins = safeJsonParse<string[]>(existing.adminRoleIdsJson, []).filter((id) => /^\d{17,20}$/.test(id));
      const mergedAdmins = [...new Set([...currentAdmins, ...envAdminRoles])];
      if (JSON.stringify(mergedAdmins) !== existing.adminRoleIdsJson) {
        syncData.adminRoleIdsJson = JSON.stringify(mergedAdmins);
      }
    }

    if (Object.keys(syncData).length > 0) {
      return prisma.botSettings.update({
        where: { id: existing.id },
        data: syncData,
      });
    }
    return existing;
  }

  const created = await prisma.botSettings.upsert({
    where: { guildId },
    update: {},
    create: {
      guildId,
      storeName: env.STORE_NAME,
      botName: env.BOT_NAME,
      systemName: env.SYSTEM_NAME,
      storeLogoUrl: env.STORE_LOGO_URL || null,
      storeBannerUrl: env.STORE_BANNER_URL || null,
      ticketBannerUrl: env.TICKET_BANNER_URL || null,
      invoiceBannerUrl: env.INVOICE_BANNER_URL || null,
      feedbackBannerUrl: env.FEEDBACK_BANNER_URL || null,
      paymentProvider: env.PAYMENT_PROVIDER,
      bankName: env.BANK_NAME,
      bankBin: env.BANK_BIN,
      bankAccountNumber: env.BANK_ACCOUNT_NUMBER,
      bankAccountHolder: env.BANK_ACCOUNT_HOLDER,
      qrMode: env.QR_MODE,
      staffRoleIdsJson: JSON.stringify(
        env.STAFF_ROLE_ID.split(/[\s,;]+/).map((s) => s.trim()).filter((s) => /^\d{17,20}$/.test(s)),
      ),
      adminRoleIdsJson: JSON.stringify(
        env.ADMIN_ROLE_ID.split(/[\s,;]+/).map((s) => s.trim()).filter((s) => /^\d{17,20}$/.test(s)),
      ),
      defaultStaffRoleId:
        env.STAFF_ROLE_ID.split(/[\s,;]+/).map((s) => s.trim()).find((s) => /^\d{17,20}$/.test(s)) || null,
      fivemEnabled: env.FIVEM_ENABLED,
      backupEnabled: env.BACKUP_ENABLED,
    },
  });

  await ensureGuildDefaults(prisma, guildId);
  return created;
}

export async function ensureGuildDefaults(prisma: PrismaClient, guildId: string): Promise<void> {
  await ensureProductCategories(prisma);

  for (const tc of DEFAULT_TICKET_CATEGORIES) {
    await prisma.ticketCategoryConfig.upsert({
      where: { guildId_key: { guildId, key: tc.key } },
      update: {},
      create: {
        guildId,
        key: tc.key,
        label: tc.label,
        emoji: tc.emoji,
        description: tc.description,
        namingFormat: tc.namingFormat,
        initialEmbedTitle: tc.initialEmbedTitle,
        initialEmbedDesc: tc.initialEmbedDesc,
        embedColor: tc.embedColor,
        sortOrder: tc.sortOrder,
      },
    });
  }

  for (const pos of DEFAULT_RECRUITMENT_POSITIONS) {
    await prisma.recruitmentPosition.upsert({
      where: { guildId_key: { guildId, key: pos.key } },
      update: {},
      create: {
        guildId,
        key: pos.key,
        name: pos.name,
        description: pos.description,
      },
    });
  }

  for (const key of Object.keys(LOG_CATEGORIES) as LogCategoryKey[]) {
    await prisma.logConfig.upsert({
      where: { guildId_category: { guildId, category: key } },
      update: {},
      create: {
        guildId,
        category: key,
        enabled: false,
      },
    });
  }
}

export async function getTicketCategories(
  prisma: PrismaClient,
  guildId: string,
  onlyEnabled = true,
): Promise<TicketCategoryConfig[]> {
  let categories = await prisma.ticketCategoryConfig.findMany({
    where: { guildId, ...(onlyEnabled ? { enabled: true } : {}) },
    orderBy: { sortOrder: 'asc' },
  });

  if (categories.length === 0) {
    await ensureGuildDefaults(prisma, guildId);
    categories = await prisma.ticketCategoryConfig.findMany({
      where: { guildId, ...(onlyEnabled ? { enabled: true } : {}) },
      orderBy: { sortOrder: 'asc' },
    });
  }
  return categories;
}

export function getAntiSpamConfig(settings: BotSettings): AntiSpamConfig {
  return {
    ...DEFAULT_ANTISPAM_CONFIG,
    ...safeJsonParse<Partial<AntiSpamConfig>>(settings.antiSpamConfigJson, {}),
  };
}

export function getAntiRaidConfig(settings: BotSettings): AntiRaidConfig {
  return {
    ...DEFAULT_ANTIRAID_CONFIG,
    ...safeJsonParse<Partial<AntiRaidConfig>>(settings.antiRaidConfigJson, {}),
  };
}

export function getFiveMConfig(settings: BotSettings): FiveMConfig {
  return {
    ...DEFAULT_FIVEM_CONFIG,
    ...safeJsonParse<Partial<FiveMConfig>>(settings.fivemConfigJson, {}),
  };
}
