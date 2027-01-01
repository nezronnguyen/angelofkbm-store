import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonInteraction,
  ButtonStyle,
  Guild,
  GuildMember,
  MessageCreateOptions,
  MessageFlags,
  MessageReaction,
  PartialMessageReaction,
  PartialUser,
  StringSelectMenuBuilder,
  StringSelectMenuInteraction,
  User,
} from 'discord.js';
import { PrismaClient } from '@prisma/client';
import { CUSTOM_IDS } from '../../config/constants';
import { getOrCreateSettings } from '../../services/settingsService';
import { registerPanelBuilder } from '../../services/panelService';
import { createBrandEmbed } from '../../utils/brand';
import { asMessagePayload, buildStudioCard } from '../../utils/componentsV2';
import { validateRoleManageable } from '../../utils/permissions';
import { logger } from '../../utils/logger';
import { dispatchSystemLog } from '../logging/loggingService';
import { BotContext } from '../../types/discord';

export async function assignAutoJoinRole(prisma: PrismaClient, member: GuildMember): Promise<boolean> {
  if (member.user.bot) return false;
  const settings = await getOrCreateSettings(prisma, member.guild.id);
  if (!settings.autoRoleId) return false;

  const role = member.guild.roles.cache.get(settings.autoRoleId);
  if (!role) return false;

  const check = validateRoleManageable(member.guild, role);
  if (!check.ok) {
    logger.warn('Auto join role cannot be assigned due to hierarchy', {
      guildId: member.guild.id,
      roleId: role.id,
      reason: check.reason,
    });
    return false;
  }

  try {
    await member.roles.add(role, 'AngelOfBKM Auto Role on Join');
    return true;
  } catch (err) {
    logger.warn('Failed to add auto-join role', { userId: member.id, error: String(err) });
    return false;
  }
}

export async function assignCustomerRole(prisma: PrismaClient, guild: Guild, userId: string): Promise<boolean> {
  const settings = await getOrCreateSettings(prisma, guild.id);
  if (!settings.customerRoleId) return false;

  const role = guild.roles.cache.get(settings.customerRoleId);
  if (!role || !validateRoleManageable(guild, role).ok) return false;

  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member || member.roles.cache.has(role.id)) return false;

  try {
    await member.roles.add(role, 'AngelOfBKM Verified Customer Role (Completed Purchase)');
    return true;
  } catch {
    return false;
  }
}

export interface RolePanelConfig {
  panelId: string;
  mode: 'BUTTON' | 'SELECT' | 'VERIFY' | 'REACTION';
  title: string;
  description: string;
  items: Array<{ roleId: string; label: string; emoji?: string; description?: string }>;
}

export async function buildRolePanelPayload(
  prisma: PrismaClient,
  guildId: string,
  config: RolePanelConfig,
): Promise<MessageCreateOptions> {
  const settings = await getOrCreateSettings(prisma, guildId);

  if (config.mode === 'VERIFY') {
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(CUSTOM_IDS.ROLE_VERIFY)
        .setLabel('✅ Xác minh tài khoản | Verify')
        .setStyle(ButtonStyle.Success),
    );
    const card = await buildStudioCard({
      settings,
      title: config.title || `✅ ${settings.storeName.toUpperCase()} – VERIFICATION`,
      description: config.description || 'Nhấn nút bên dưới để xác minh tài khoản và truy cập máy chủ.',
      actionRows: [row],
    });
    return asMessagePayload(card);
  }

  if (config.mode === 'REACTION') {
    const lines = config.items.map((it) => `${it.emoji || '✨'} — <@&${it.roleId}> (${it.label})`);
    const card = await buildStudioCard({
      settings,
      title: config.title || `🎭 ${settings.storeName.toUpperCase()} – REACTION ROLES`,
      description: `${config.description || 'Thả cảm xúc (Reaction) bên dưới để tự nhận/gỡ vai trò.'}\n\n${lines.join('\n') || 'Chưa có role'}`,
    });
    return asMessagePayload(card);
  }

  if (config.mode === 'SELECT') {
    const menu = new StringSelectMenuBuilder()
      .setCustomId(`${CUSTOM_IDS.ROLE_SELECT}:${config.panelId}`)
      .setPlaceholder('🎭 Chọn role bạn muốn nhận hoặc gỡ...')
      .setMinValues(1)
      .setMaxValues(Math.min(config.items.length, 25))
      .addOptions(
        config.items.slice(0, 25).map((it) => ({
          label: it.label.slice(0, 100),
          value: it.roleId,
          description: (it.description || 'Nhấn để bật/tắt role này').slice(0, 100),
          ...(it.emoji ? { emoji: it.emoji } : {}),
        })),
      );
    const card = await buildStudioCard({
      settings,
      title: config.title || `🎭 ${settings.storeName.toUpperCase()} – CHỌN ROLE`,
      description: config.description || 'Chọn vai trò trong danh sách bên dưới để tự nhận hoặc gỡ.',
      actionRows: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(menu)],
    });
    return asMessagePayload(card);
  }

  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  for (let i = 0; i < Math.min(config.items.length, 25); i += 5) {
    const row = new ActionRowBuilder<ButtonBuilder>();
    for (const item of config.items.slice(i, i + 5)) {
      const btn = new ButtonBuilder()
        .setCustomId(`${CUSTOM_IDS.ROLE_BUTTON}:${item.roleId}`)
        .setLabel(item.label.slice(0, 80))
        .setStyle(ButtonStyle.Secondary);
      if (item.emoji) btn.setEmoji(item.emoji);
      row.addComponents(btn);
    }
    rows.push(row);
  }
  const card = await buildStudioCard({
    settings,
    title: config.title || `🎭 ${settings.storeName.toUpperCase()} – CHỌN ROLE`,
    description: config.description || 'Nhấn nút bên dưới để tự nhận hoặc gỡ vai trò.',
    actionRows: rows,
  });
  return asMessagePayload(card);
}

export function registerRolePanel(): void {
  registerPanelBuilder('ROLE', async (prisma, guildId, rawConfig) =>
    buildRolePanelPayload(prisma, guildId, rawConfig as unknown as RolePanelConfig),
  );
}

export async function handleRoleButtonInteraction(
  interaction: ButtonInteraction,
  ctx: BotContext,
): Promise<boolean> {
  if (!interaction.guild || !interaction.guildId) return false;

  if (interaction.customId === CUSTOM_IDS.ROLE_VERIFY) {
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    if (!settings.verifiedRoleId) {
      await interaction.reply({
        content: '⚠️ Chưa cấu hình Verified Role. Admin hãy dùng `/role-config` để thiết lập.',
        flags: MessageFlags.Ephemeral,
      });
      return true;
    }
    const role = interaction.guild.roles.cache.get(settings.verifiedRoleId);
    if (!role) {
      await interaction.reply({ content: '❌ Verified Role không còn tồn tại.', flags: MessageFlags.Ephemeral });
      return true;
    }
    const check = validateRoleManageable(interaction.guild, role);
    if (!check.ok) {
      await interaction.reply({ content: `❌ ${check.reason}`, flags: MessageFlags.Ephemeral });
      return true;
    }
    const member = interaction.member as GuildMember;
    if (member.roles.cache.has(role.id)) {
      await interaction.reply({ content: '✅ Tài khoản của bạn đã được xác minh trước đó.', flags: MessageFlags.Ephemeral });
      return true;
    }
    await member.roles.add(role, 'Verified via AngelOfBKM Verification Panel');
    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      category: 'ROLE_LOG',
      action: 'MEMBER_VERIFIED',
      actorId: interaction.user.id,
      targetId: interaction.user.id,
      description: `<@${interaction.user.id}> đã xác minh và nhận role <@&${role.id}>.`,
    });
    await interaction.reply({ content: `✅ Xác minh thành công! Bạn đã nhận role <@&${role.id}>.`, flags: MessageFlags.Ephemeral });
    return true;
  }

  if (!interaction.customId.startsWith(`${CUSTOM_IDS.ROLE_BUTTON}:`)) return false;

  const roleId = interaction.customId.slice(CUSTOM_IDS.ROLE_BUTTON.length + 1);
  const role = interaction.guild.roles.cache.get(roleId);
  if (!role) {
    await interaction.reply({ content: '❌ Role này không còn tồn tại.', flags: MessageFlags.Ephemeral });
    return true;
  }
  const check = validateRoleManageable(interaction.guild, role);
  if (!check.ok) {
    await interaction.reply({ content: `❌ ${check.reason}`, flags: MessageFlags.Ephemeral });
    return true;
  }

  const member = interaction.member as GuildMember;
  if (member.roles.cache.has(role.id)) {
    await member.roles.remove(role, 'Button role toggle');
    await interaction.reply({ content: `➖ Đã gỡ role <@&${role.id}>.`, flags: MessageFlags.Ephemeral });
  } else {
    await member.roles.add(role, 'Button role toggle');
    await interaction.reply({ content: `➕ Đã nhận role <@&${role.id}>.`, flags: MessageFlags.Ephemeral });
  }
  return true;
}

export async function handleRoleSelectInteraction(
  interaction: StringSelectMenuInteraction,
  _ctx: BotContext,
): Promise<boolean> {
  if (!interaction.guild || !interaction.customId.startsWith(`${CUSTOM_IDS.ROLE_SELECT}:`)) return false;

  const member = interaction.member as GuildMember;
  const added: string[] = [];
  const removed: string[] = [];
  const errors: string[] = [];

  for (const roleId of interaction.values) {
    const role = interaction.guild.roles.cache.get(roleId);
    if (!role) continue;
    const check = validateRoleManageable(interaction.guild, role);
    if (!check.ok) {
      errors.push(`${role.name}: ${check.reason}`);
      continue;
    }
    if (member.roles.cache.has(role.id)) {
      await member.roles.remove(role, 'Select Menu role toggle').catch(() => null);
      removed.push(`<@&${role.id}>`);
    } else {
      await member.roles.add(role, 'Select Menu role toggle').catch(() => null);
      added.push(`<@&${role.id}>`);
    }
  }

  const summary: string[] = [];
  if (added.length > 0) summary.push(`➕ Đã thêm: ${added.join(', ')}`);
  if (removed.length > 0) summary.push(`➖ Đã gỡ: ${removed.join(', ')}`);
  if (errors.length > 0) summary.push(`⚠️ Lỗi: ${errors.join('; ')}`);

  await interaction.reply({
    content: summary.join('\n') || 'Không có thay đổi role nào.',
    flags: MessageFlags.Ephemeral,
  });
  return true;
}

export async function handleReactionRoleChange(
  prisma: PrismaClient,
  reaction: MessageReaction | PartialMessageReaction,
  user: User | PartialUser,
  added: boolean,
): Promise<void> {
  if (user.bot) return;
  if (reaction.partial) {
    try {
      await reaction.fetch();
    } catch {
      return;
    }
  }
  const guild = reaction.message.guild;
  if (!guild) return;

  const emojiKey = reaction.emoji.id || reaction.emoji.name;
  if (!emojiKey) return;

  const config = await prisma.roleConfiguration.findFirst({
    where: {
      guildId: guild.id,
      type: 'REACTION_ROLE',
      messageId: reaction.message.id,
      emoji: emojiKey,
      enabled: true,
    },
  });
  if (!config) return;

  const role = guild.roles.cache.get(config.roleId);
  if (!role || !validateRoleManageable(guild, role).ok) return;

  const member = await guild.members.fetch(user.id).catch(() => null);
  if (!member) return;

  try {
    if (added) {
      await member.roles.add(role, 'AngelOfBKM Reaction Role');
    } else {
      await member.roles.remove(role, 'AngelOfBKM Reaction Role removed');
    }
  } catch (err) {
    logger.warn('Reaction role update failed', { userId: user.id, roleId: role.id, error: String(err) });
  }
}
