import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonInteraction,
  ButtonStyle,
  ChannelType,
  Client,
  Guild,
  GuildMember,
  Message,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
  TextChannel,
} from 'discord.js';
import { PrismaClient } from '@prisma/client';
import { CUSTOM_IDS } from '../../config/constants';
import { AntiRaidConfig, AntiSpamConfig, getAntiRaidConfig, getAntiSpamConfig, getOrCreateSettings } from '../../services/settingsService';
import { isAdminMember, isStaffMember, validateRoleManageable } from '../../utils/permissions';
import { createBrandEmbed } from '../../utils/brand';
import { logger } from '../../utils/logger';
import { dispatchSystemLog } from '../logging/loggingService';
import { createModerationRecord } from '../moderation/moderationService';
import { BotContext, SlashCommand } from '../../types/discord';

interface UserMessageEntry {
  timestamp: number;
  normalizedContent: string;
  linkCount: number;
}

export interface SpamEvaluation {
  triggered: boolean;
  reasons: string[];
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface RaidJoinEvaluation {
  massJoinDetected: boolean;
  suspiciousNewAccount: boolean;
  recentJoinCount: number;
  accountAgeHours: number;
}

const LINK_REGEX = /(https?:\/\/[^\s]+|discord\.gg\/[^\s]+|discord\.com\/invite\/[^\s]+)/gi;
const SUSPICIOUS_SCAM_PATTERNS = [
  /free\s+nitro/i,
  /steam\s*gift.*http/i,
  /airdrop.*http/i,
  /@everyone.*http/i,
];

/**
 * Pure, testable Anti-Spam & Anti-Raid detection engine.
 */
export class SecurityDetector {
  private readonly userMessages = new Map<string, UserMessageEntry[]>();
  private readonly guildJoins = new Map<string, number[]>();

  evaluateMessage(
    guildId: string,
    userId: string,
    content: string,
    mentionCount: number,
    config: AntiSpamConfig,
    now = Date.now(),
  ): SpamEvaluation {
    if (!config.enabled) return { triggered: false, reasons: [], severity: 'LOW' };

    const key = `${guildId}:${userId}`;
    const windowMs = Math.max(2, config.windowSeconds) * 1000;
    const normalized = content.trim().toLowerCase().replace(/\s+/g, ' ');
    const links = content.match(LINK_REGEX) || [];

    const history = (this.userMessages.get(key) || []).filter((e) => now - e.timestamp <= windowMs);
    history.push({ timestamp: now, normalizedContent: normalized, linkCount: links.length });
    this.userMessages.set(key, history);

    const reasons: string[] = [];

    if (history.length >= config.maxMessagesPerWindow) {
      reasons.push(`Message flooding (${history.length} tin nhắn trong ${config.windowSeconds}s)`);
    }

    if (normalized.length >= 3) {
      const dupCount = history.filter((e) => e.normalizedContent === normalized).length;
      if (dupCount >= config.maxDuplicates) {
        reasons.push(`Tin nhắn lặp lại (${dupCount} lần giống nhau)`);
      }
    }

    if (mentionCount >= config.maxMentions) {
      reasons.push(`Tag quá nhiều người/role (${mentionCount} mentions)`);
    }

    const totalLinksInWindow = history.reduce((sum, e) => sum + e.linkCount, 0);
    if (totalLinksInWindow >= config.maxLinks && links.length > 0) {
      reasons.push(`Spam liên kết lặp lại (${totalLinksInWindow} links trong ${config.windowSeconds}s)`);
    }

    for (const pattern of SUSPICIOUS_SCAM_PATTERNS) {
      if (pattern.test(content)) {
        reasons.push('Phát hiện mẫu tin nhắn nghi vấn scam/phishing');
        break;
      }
    }

    const severity = reasons.length >= 2 ? 'HIGH' : reasons.length === 1 ? 'MEDIUM' : 'LOW';
    return { triggered: reasons.length > 0, reasons, severity };
  }

  evaluateMemberJoin(
    guildId: string,
    accountCreatedAt: Date,
    config: AntiRaidConfig,
    now = Date.now(),
  ): RaidJoinEvaluation {
    if (!config.enabled) {
      return { massJoinDetected: false, suspiciousNewAccount: false, recentJoinCount: 0, accountAgeHours: 9999 };
    }

    const windowMs = Math.max(5, config.joinWindowSeconds) * 1000;
    const joins = (this.guildJoins.get(guildId) || []).filter((ts) => now - ts <= windowMs);
    joins.push(now);
    this.guildJoins.set(guildId, joins);

    const accountAgeHours = Math.max(0, (now - accountCreatedAt.getTime()) / 3_600_000);
    const suspiciousNewAccount = accountAgeHours < config.minAccountAgeHours;
    const massJoinDetected = joins.length >= config.joinThreshold;

    return {
      massJoinDetected,
      suspiciousNewAccount,
      recentJoinCount: joins.length,
      accountAgeHours: Number(accountAgeHours.toFixed(2)),
    };
  }

  reset(): void {
    this.userMessages.clear();
    this.guildJoins.clear();
  }
}

export const securityDetector = new SecurityDetector();
const lockedChannelIdsByGuild = new Map<string, string[]>();

/**
 * Inspects live messages for spam/flood/mentions/links and applies SAFE temporary restrictions
 * (delete message + temporary timeout, NEVER automatic permanent ban).
 */
export async function inspectMessageForSpam(message: Message, ctx: BotContext): Promise<boolean> {
  if (!message.guild || !message.guildId || message.author.bot || !message.member) return false;

  const settings = await getOrCreateSettings(ctx.prisma, message.guildId);
  const config = getAntiSpamConfig(settings);
  if (!config.enabled) return false;

  // Exempt staff, admins, and configured exempt roles
  if (isStaffMember(message.member, settings)) return false;
  if (config.exemptRoleIds.some((rid) => message.member?.roles.cache.has(rid))) return false;

  const mentionCount =
    message.mentions.users.size + message.mentions.roles.size + (message.mentions.everyone ? 5 : 0);

  const evalResult = securityDetector.evaluateMessage(
    message.guildId,
    message.author.id,
    message.content || '',
    mentionCount,
    config,
  );

  if (!evalResult.triggered) return false;

  // Delete offending message safely
  await message.delete().catch(() => null);

  // Apply temporary timeout (never blind permanent ban)
  const timeoutSec = Math.max(1, config.timeoutMinutes) * 60;
  let timedOut = false;
  if (message.member.moderatable) {
    try {
      await message.member.timeout(timeoutSec * 1000, `AngelOfBKM Anti-Spam: ${evalResult.reasons.join('; ')}`);
      timedOut = true;
    } catch (err) {
      logger.warn('Anti-spam timeout failed', { userId: message.author.id, error: String(err) });
    }
  }

  await createModerationRecord(ctx.prisma, ctx.client, {
    guildId: message.guildId,
    targetUser: { id: message.author.id, username: message.author.username, displayName: message.author.displayName },
    moderatorId: ctx.client.user?.id || 'SYSTEM',
    action: 'ANTISPAM_TIMEOUT',
    reason: evalResult.reasons.join(' | '),
    durationSeconds: timedOut ? timeoutSec : null,
    channelId: message.channelId,
  });

  if (message.channel.isTextBased() && 'send' in message.channel) {
    const warn = await (message.channel as TextChannel)
      .send(`🛡️ <@${message.author.id}> bị hạn chế tạm thời do **Anti-Spam**: ${evalResult.reasons[0]}.`)
      .catch(() => null);
    if (warn) setTimeout(() => warn.delete().catch(() => null), 8000);
  }

  return true;
}

/**
 * Evaluates incoming member joins for mass raids and suspicious brand-new accounts.
 */
export async function inspectMemberJoinForRaid(member: GuildMember, ctx: BotContext): Promise<void> {
  if (member.user.bot) return;

  const settings = await getOrCreateSettings(ctx.prisma, member.guild.id);
  const config = getAntiRaidConfig(settings);
  if (!config.enabled) return;

  const result = securityDetector.evaluateMemberJoin(member.guild.id, member.user.createdAt, config);

  if (result.suspiciousNewAccount) {
    let quarantineNote = 'Chưa cấu hình Quarantine Role';
    if (config.quarantineRoleId) {
      const role = member.guild.roles.cache.get(config.quarantineRoleId);
      if (role && validateRoleManageable(member.guild, role).ok) {
        await member.roles.add(role, 'AngelOfBKM Anti-Raid: Suspicious new account verification hold').catch(() => null);
        quarantineNote = `Đã gán role xác minh/cách ly <@&${role.id}>`;
      }
    }

    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: member.guild.id,
      category: 'ANTIRAID_LOG',
      action: 'SUSPICIOUS_NEW_ACCOUNT',
      targetId: member.id,
      result: 'WARNING',
      description: `Phát hiện tài khoản mới bất thường tham gia server (<@${member.id}>).`,
      fields: [
        { name: '🕒 Tuổi tài khoản', value: `${result.accountAgeHours} giờ (Ngưỡng: ${config.minAccountAgeHours}h)`, inline: true },
        { name: '🛡️ Xử lý tạm thời', value: quarantineNote, inline: true },
      ],
    });
  }

  if (result.massJoinDetected) {
    let lockdownNote = 'Chế độ tự động lockdown đang tắt — Đã gửi cảnh báo Staff.';
    if (config.autoLockdown && !config.lockdownActive) {
      const locked = await triggerEmergencyLockdown(ctx.prisma, ctx.client, member.guild, ctx.client.user?.id || 'SYSTEM', `Mass join detected (${result.recentJoinCount} joins/${config.joinWindowSeconds}s)`);
      lockdownNote = `🚨 ĐÃ KÍCH HOẠT EMERGENCY LOCKDOWN (${locked} kênh đã tạm khóa)!`;
    }

    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: member.guild.id,
      category: 'ANTIRAID_LOG',
      action: 'MASS_JOIN_ALERT',
      targetId: member.id,
      result: 'BLOCKED',
      description: `🚨 **CẢNH BÁO RAID!** Phát hiện **${result.recentJoinCount}** thành viên tham gia chỉ trong **${config.joinWindowSeconds} giây**!\n\n${lockdownNote}`,
    });
  }
}

export async function triggerEmergencyLockdown(
  prisma: PrismaClient,
  client: Client,
  guild: Guild,
  actorId: string,
  reason: string,
): Promise<number> {
  const lockedIds: string[] = [];
  const channels = guild.channels.cache.filter((ch) => ch.type === ChannelType.GuildText);

  for (const ch of channels.values()) {
    const textCh = ch as TextChannel;
    const everyonePerms = textCh.permissionsFor(guild.id);
    if (everyonePerms?.has(PermissionFlagsBits.SendMessages)) {
      try {
        await textCh.permissionOverwrites.edit(
          guild.id,
          { SendMessages: false },
          { reason: `AngelOfBKM Emergency Lockdown: ${reason}` },
        );
        lockedIds.push(textCh.id);
      } catch {
        // Skip channels bot cannot manage
      }
    }
  }

  lockedChannelIdsByGuild.set(guild.id, lockedIds);

  const settings = await getOrCreateSettings(prisma, guild.id);
  const cfg = getAntiRaidConfig(settings);
  cfg.lockdownActive = true;
  await prisma.botSettings.update({
    where: { guildId: guild.id },
    data: { antiRaidConfigJson: JSON.stringify(cfg) },
  });

  await dispatchSystemLog(prisma, client, {
    guildId: guild.id,
    category: 'ANTIRAID_LOG',
    action: 'EMERGENCY_LOCKDOWN_ENABLED',
    actorId,
    result: 'WARNING',
    description: `🚨 Đã bật **Emergency Server Lockdown** (${lockedIds.length} kênh công khai đã khóa).\n📝 Lý do: ${reason}`,
  });

  return lockedIds.length;
}

export async function liftEmergencyLockdown(
  prisma: PrismaClient,
  client: Client,
  guild: Guild,
  actorId: string,
): Promise<number> {
  const lockedIds = lockedChannelIdsByGuild.get(guild.id) || [];
  let unlocked = 0;

  for (const chId of lockedIds) {
    const ch = guild.channels.cache.get(chId);
    if (ch && ch.type === ChannelType.GuildText) {
      try {
        await (ch as TextChannel).permissionOverwrites.edit(
          guild.id,
          { SendMessages: null },
          { reason: `AngelOfBKM Lockdown lifted by ${actorId}` },
        );
        unlocked += 1;
      } catch {
        // ignore
      }
    }
  }
  lockedChannelIdsByGuild.delete(guild.id);

  const settings = await getOrCreateSettings(prisma, guild.id);
  const cfg = getAntiRaidConfig(settings);
  cfg.lockdownActive = false;
  await prisma.botSettings.update({
    where: { guildId: guild.id },
    data: { antiRaidConfigJson: JSON.stringify(cfg) },
  });

  await dispatchSystemLog(prisma, client, {
    guildId: guild.id,
    category: 'ANTIRAID_LOG',
    action: 'EMERGENCY_LOCKDOWN_LIFTED',
    actorId,
    result: 'SUCCESS',
    description: `✅ Đã tắt **Emergency Server Lockdown** (mở lại ${unlocked} kênh).`,
  });

  return unlocked;
}

export async function handleAntiRaidButton(interaction: ButtonInteraction, ctx: BotContext): Promise<boolean> {
  if (interaction.customId !== CUSTOM_IDS.ANTIRAID_UNLOCK) return false;
  if (!interaction.guild || !interaction.guildId) return true;

  const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
  if (!isAdminMember(interaction.member as GuildMember | null, settings)) {
    await interaction.reply({ content: '❌ Chỉ Quản trị viên mới có thể gỡ Lockdown.', flags: MessageFlags.Ephemeral });
    return true;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const unlocked = await liftEmergencyLockdown(ctx.prisma, ctx.client, interaction.guild, interaction.user.id);
  await interaction.editReply(`🔓 Đã gỡ chế độ Emergency Lockdown và mở khóa ${unlocked} kênh!`);
  return true;
}

export const antiRaidCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('antiraid')
    .setDescription('Điều khiển hệ thống bảo vệ Anti-Spam / Anti-Raid & Lockdown (Admin)')
    .addSubcommand((s) =>
      s
        .setName('lockdown')
        .setDescription('Kích hoạt khóa khẩn cấp toàn bộ kênh công khai')
        .addStringOption((o) => o.setName('reason').setDescription('Lý do lockdown').setRequired(true)),
    )
    .addSubcommand((s) => s.setName('unlock').setDescription('Gỡ chế độ Emergency Lockdown'))
    .addSubcommand((s) => s.setName('status').setDescription('Xem trạng thái Anti-Spam & Anti-Raid')),
  async execute(interaction, ctx) {
    if (!interaction.guild || !interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!isAdminMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Quản trị viên mới có quyền điều khiển Anti-Raid.', flags: MessageFlags.Ephemeral });
      return;
    }

    const sub = interaction.options.getSubcommand();
    const spamCfg = getAntiSpamConfig(settings);
    const raidCfg = getAntiRaidConfig(settings);

    if (sub === 'status') {
      const embed = createBrandEmbed(settings, {
        colorType: raidCfg.lockdownActive ? 'danger' : 'success',
        title: '🛡️ TRẠNG THÁI BẢO MẬT – ANTI-SPAM & ANTI-RAID',
      }).addFields(
        {
          name: '💬 Anti-Spam',
          value: `Trạng thái: **${spamCfg.enabled ? '🟢 BẬT' : '🔴 TẮT'}**\nNgưỡng flood: ${spamCfg.maxMessagesPerWindow} tin / ${spamCfg.windowSeconds}s\nLặp tin: ${spamCfg.maxDuplicates} | Mentions: ${spamCfg.maxMentions} | Links: ${spamCfg.maxLinks}\nTimeout: ${spamCfg.timeoutMinutes} phút`,
          inline: true,
        },
        {
          name: '🚨 Anti-Raid',
          value: `Trạng thái: **${raidCfg.enabled ? '🟢 BẬT' : '🔴 TẮT'}**\nNgưỡng Mass Join: ${raidCfg.joinThreshold} người / ${raidCfg.joinWindowSeconds}s\nTuổi TK tối thiểu: ${raidCfg.minAccountAgeHours}h\nAuto Lockdown: ${raidCfg.autoLockdown ? 'Có' : 'Không'}\nLockdown hiện tại: **${raidCfg.lockdownActive ? '🔴 ĐANG BẬT' : '🟢 Bình thường'}**`,
          inline: true,
        },
      );
      await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
      return;
    }

    await interaction.deferReply();
    if (sub === 'lockdown') {
      const reason = interaction.options.getString('reason', true);
      const count = await triggerEmergencyLockdown(ctx.prisma, ctx.client, interaction.guild, interaction.user.id, reason);
      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(CUSTOM_IDS.ANTIRAID_UNLOCK)
          .setLabel('🔓 Gỡ Emergency Lockdown')
          .setStyle(ButtonStyle.Success),
      );
      await interaction.editReply({
        embeds: [
          createBrandEmbed(settings, {
            colorType: 'danger',
            title: '🚨 EMERGENCY SERVER LOCKDOWN ACTIVATED',
            description: `Đã khóa tạm thời **${count}** kênh công khai để bảo vệ máy chủ.\n📝 **Lý do:** ${reason}`,
          }),
        ],
        components: [row],
      });
      return;
    }

    const unlocked = await liftEmergencyLockdown(ctx.prisma, ctx.client, interaction.guild, interaction.user.id);
    await interaction.editReply(`🔓 Đã gỡ **Emergency Lockdown** và mở lại **${unlocked}** kênh công khai!`);
  },
};
