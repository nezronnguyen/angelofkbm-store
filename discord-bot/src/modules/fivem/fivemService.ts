import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonInteraction,
  ButtonStyle,
  GuildMember,
  MessageCreateOptions,
  MessageFlags,
  ModalBuilder,
  ModalSubmitInteraction,
  StringSelectMenuBuilder,
  StringSelectMenuInteraction,
  TextChannel,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';
import { FiveMSubmission, PrismaClient } from '@prisma/client';
import { CUSTOM_IDS, FIVEM_SUBMISSION_TYPES, FiveMSubmissionType } from '../../config/constants';
import { ensureUser, nextSequence } from '../../database/prisma';
import { getFiveMConfig, getOrCreateSettings } from '../../services/settingsService';
import { registerPanelBuilder } from '../../services/panelService';
import { createBrandEmbed } from '../../utils/brand';
import { asMessagePayload, buildStudioCard } from '../../utils/componentsV2';
import { isStaffMember, validateRoleManageable } from '../../utils/permissions';
import { safeJsonParse, truncate } from '../../utils/format';
import { formatDateTimeVN } from '../../utils/time';
import { dispatchSystemLog } from '../logging/loggingService';
import { fivemAdapter } from './fivemAdapter';
import { BotContext } from '../../types/discord';

export async function buildFiveMPanelPayload(
  prisma: PrismaClient,
  guildId: string,
): Promise<MessageCreateOptions> {
  const settings = await getOrCreateSettings(prisma, guildId);

  const menu = new StringSelectMenuBuilder()
    .setCustomId(CUSTOM_IDS.FIVEM_SELECT)
    .setPlaceholder('🎮 Chọn biểu mẫu FiveM RP...')
    .addOptions(
      Object.values(FIVEM_SUBMISSION_TYPES).map((t) => ({
        label: truncate(t.label, 100),
        value: t.key,
        emoji: t.emoji,
      })),
    );

  const card = await buildStudioCard({
    settings,
    title: '🎮 ANGELOFBKM FIVEM RP – PORTAL CENTER',
    subtitle: '> 🪪 **Whitelist • LSPD • EMS • Character • Reports • Appeals**',
    description: [
      `Chào mừng bạn đến với **Cổng Dịch Vụ FiveM Roleplay** của **${settings.storeName}**!`,
      '',
      ...Object.values(FIVEM_SUBMISSION_TYPES).map((t) => `${t.emoji} **${t.label}**`),
    ].join('\n'),
    bannerType: 'store',
    actionRows: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(menu)],
    footer: `${settings.storeName} • FiveM RP Integration Module`,
  });

  return asMessagePayload(card);
}

export function registerFiveMPanel(): void {
  registerPanelBuilder('FIVEM', async (prisma, guildId) => buildFiveMPanelPayload(prisma, guildId));
}

function buildFiveMModal(type: FiveMSubmissionType): ModalBuilder {
  const meta = FIVEM_SUBMISSION_TYPES[type];
  const modal = new ModalBuilder()
    .setCustomId(`${CUSTOM_IDS.FIVEM_MODAL}:${type}`)
    .setTitle(truncate(`${meta.emoji} ${meta.label}`, 45));

  const isReportOrAppeal = type === 'PLAYER_REPORT' || type === 'VIOLATION_REPORT' || type === 'BAN_APPEAL';

  const field1 = new TextInputBuilder()
    .setCustomId('fm_identifier')
    .setLabel(isReportOrAppeal ? 'Tên nhân vật / Steam / Discord liên quan' : 'Tên nhân vật IC & Steam Hex / CFX')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(120);

  const field2 = new TextInputBuilder()
    .setCustomId('fm_summary')
    .setLabel(isReportOrAppeal ? 'Tiêu đề sự việc / Mã lệnh cấm' : 'Tuổi OOC & Thời gian chơi RP')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(150);

  const field3 = new TextInputBuilder()
    .setCustomId('fm_details')
    .setLabel(isReportOrAppeal ? 'Mô tả chi tiết sự việc / Kháng cáo' : 'Tiểu sử nhân vật / Kinh nghiệm ngành')
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(1000);

  const field4 = new TextInputBuilder()
    .setCustomId('fm_extra')
    .setLabel(isReportOrAppeal ? 'Bằng chứng (Link ảnh/Video) hoặc nhân chứng' : 'Hiểu biết luật RP & Cam kết tuân thủ')
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(800);

  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(field1),
    new ActionRowBuilder<TextInputBuilder>().addComponents(field2),
    new ActionRowBuilder<TextInputBuilder>().addComponents(field3),
    new ActionRowBuilder<TextInputBuilder>().addComponents(field4),
  );

  return modal;
}

export async function createFiveMSubmission(
  prisma: PrismaClient,
  input: {
    guildId: string;
    type: FiveMSubmissionType;
    user: { id: string; username: string; displayName?: string | null };
    identifier: string;
    summary: string;
    details: string;
    extra: string;
  },
): Promise<FiveMSubmission> {
  return prisma.$transaction(async (tx) => {
    await ensureUser(tx, input.user);
    const seq = await nextSequence(tx, `FIVEM:${input.guildId}`);
    const submissionCode = `RP-${String(seq).padStart(4, '0')}`;

    return tx.fiveMSubmission.create({
      data: {
        submissionCode,
        guildId: input.guildId,
        type: input.type,
        applicantId: input.user.id,
        title: `${FIVEM_SUBMISSION_TYPES[input.type].label} – ${input.identifier}`,
        payloadJson: JSON.stringify({
          identifier: input.identifier,
          summary: input.summary,
          details: input.details,
          extra: input.extra,
        }),
        status: 'PENDING',
      },
    });
  });
}

export function buildFiveMSubmissionEmbed(
  settings: Awaited<ReturnType<typeof getOrCreateSettings>>,
  sub: FiveMSubmission,
) {
  const payload = safeJsonParse<Record<string, string>>(sub.payloadJson, {});
  const meta = FIVEM_SUBMISSION_TYPES[sub.type as FiveMSubmissionType] || { emoji: '🎮', label: sub.type };
  const colorMap: Record<string, 'warning' | 'primary' | 'success' | 'danger'> = {
    PENDING: 'warning',
    UNDER_REVIEW: 'primary',
    APPROVED: 'success',
    REJECTED: 'danger',
  };

  const embed = createBrandEmbed(settings, {
    colorType: colorMap[sub.status] || 'primary',
    title: `${meta.emoji} FIVEM RP – ${sub.submissionCode} [${sub.status}]`,
    description: `**Loại hồ sơ:** ${meta.label}\n**Người gửi:** <@${sub.applicantId}> (\`${sub.applicantId}\`)`,
  }).addFields(
    { name: '🪪 Định danh IC / Đối tượng', value: truncate(payload.identifier || '—', 1024), inline: true },
    { name: '📌 Tóm tắt / OOC', value: truncate(payload.summary || '—', 1024), inline: true },
    { name: '📅 Thời gian gửi', value: formatDateTimeVN(sub.createdAt), inline: true },
    { name: '📝 Nội dung chi tiết', value: truncate(payload.details || '—', 1024), inline: false },
    { name: '📎 Bằng chứng / Cam kết', value: truncate(payload.extra || '—', 1024), inline: false },
  );

  if (sub.reviewerId) {
    embed.addFields(
      { name: '⚖️ Người xét duyệt', value: `<@${sub.reviewerId}>`, inline: true },
      { name: '🕒 Lúc duyệt', value: sub.reviewedAt ? formatDateTimeVN(sub.reviewedAt) : '—', inline: true },
    );
  }
  if (sub.reviewNote) {
    embed.addFields({ name: '💬 Ghi chú duyệt', value: sub.reviewNote, inline: false });
  }
  return embed;
}

export function buildFiveMReviewButtons(subId: number, disabled = false): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${CUSTOM_IDS.FIVEM_APPROVE}:${subId}`)
      .setLabel('✅ Approve')
      .setStyle(ButtonStyle.Success)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`${CUSTOM_IDS.FIVEM_REJECT}:${subId}`)
      .setLabel('❌ Reject')
      .setStyle(ButtonStyle.Danger)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`${CUSTOM_IDS.FIVEM_PENDING}:${subId}`)
      .setLabel('⏳ Under Review')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
  );
}

export async function handleFiveMSelect(interaction: StringSelectMenuInteraction, ctx: BotContext): Promise<boolean> {
  if (interaction.customId !== CUSTOM_IDS.FIVEM_SELECT) return false;
  if (!interaction.guildId) return true;

  const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
  if (!settings.fivemEnabled) {
    await interaction.reply({ content: '⚠️ Module FiveM RP hiện đang tắt trên server này.', flags: MessageFlags.Ephemeral });
    return true;
  }

  const type = interaction.values[0] as FiveMSubmissionType;
  if (!(type in FIVEM_SUBMISSION_TYPES)) return true;

  await interaction.showModal(buildFiveMModal(type));
  return true;
}

export async function handleFiveMModal(interaction: ModalSubmitInteraction, ctx: BotContext): Promise<boolean> {
  if (!interaction.guild || !interaction.guildId) return false;

  if (interaction.customId.startsWith(`${CUSTOM_IDS.FIVEM_MODAL}:`)) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const type = interaction.customId.slice(CUSTOM_IDS.FIVEM_MODAL.length + 1) as FiveMSubmissionType;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const fmCfg = getFiveMConfig(settings);

    const sub = await createFiveMSubmission(ctx.prisma, {
      guildId: interaction.guildId,
      type,
      user: { id: interaction.user.id, username: interaction.user.username, displayName: interaction.user.displayName },
      identifier: interaction.fields.getTextInputValue('fm_identifier'),
      summary: interaction.fields.getTextInputValue('fm_summary'),
      details: interaction.fields.getTextInputValue('fm_details'),
      extra: interaction.fields.getTextInputValue('fm_extra'),
    });

    if (fmCfg.reviewChannelId) {
      const ch = await ctx.client.channels.fetch(fmCfg.reviewChannelId).catch(() => null);
      if (ch && ch.isTextBased() && 'send' in ch) {
        const sent = await (ch as TextChannel).send({
          embeds: [buildFiveMSubmissionEmbed(settings, sub)],
          components: [buildFiveMReviewButtons(sub.id)],
        });
        await ctx.prisma.fiveMSubmission.update({
          where: { id: sub.id },
          data: { reviewMessageId: sent.id, reviewChannelId: ch.id },
        });
      }
    }

    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      category: 'ADMIN_ACTION_LOG',
      action: `FIVEM_${type}_SUBMITTED`,
      actorId: interaction.user.id,
      description: `Hồ sơ FiveM RP \`${sub.submissionCode}\` (${type}) đã được gửi bởi <@${interaction.user.id}>.`,
    });

    await interaction.editReply(`✅ Đã gửi hồ sơ FiveM RP **${sub.submissionCode}** thành công! Ban Quản Trị sẽ sớm xét duyệt.`);
    return true;
  }

  if (interaction.customId.startsWith(`${CUSTOM_IDS.FIVEM_REJECT_MODAL}:`)) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const subId = Number(interaction.customId.slice(CUSTOM_IDS.FIVEM_REJECT_MODAL.length + 1));
    const reason = interaction.fields.getTextInputValue('fm_reject_reason').trim();
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);

    const updated = await ctx.prisma.fiveMSubmission.update({
      where: { id: subId },
      data: { status: 'REJECTED', reviewerId: interaction.user.id, reviewNote: reason, reviewedAt: new Date() },
    });

    if (updated.reviewChannelId && updated.reviewMessageId) {
      const ch = await ctx.client.channels.fetch(updated.reviewChannelId).catch(() => null);
      if (ch && ch.isTextBased()) {
        const msg = await (ch as TextChannel).messages.fetch(updated.reviewMessageId).catch(() => null);
        if (msg) {
          await msg.edit({
            embeds: [buildFiveMSubmissionEmbed(settings, updated)],
            components: [buildFiveMReviewButtons(updated.id, true)],
          }).catch(() => null);
        }
      }
    }

    const user = await ctx.client.users.fetch(updated.applicantId).catch(() => null);
    if (user) {
      await user.send({
        embeds: [
          createBrandEmbed(settings, {
            colorType: 'danger',
            title: `❌ FIVEM RP – HỒ SƠ ${updated.submissionCode} BỊ TỪ CHỐI`,
            description: `Hồ sơ **${updated.title}** chưa được duyệt.\n📝 **Lý do:** ${reason}`,
          }),
        ],
      }).catch(() => null);
    }

    await interaction.editReply(`✅ Đã từ chối hồ sơ \`${updated.submissionCode}\`.`);
    return true;
  }

  return false;
}

export async function handleFiveMButton(interaction: ButtonInteraction, ctx: BotContext): Promise<boolean> {
  if (!interaction.guild || !interaction.guildId) return false;

  const isApprove = interaction.customId.startsWith(`${CUSTOM_IDS.FIVEM_APPROVE}:`);
  const isReject = interaction.customId.startsWith(`${CUSTOM_IDS.FIVEM_REJECT}:`);
  const isPending = interaction.customId.startsWith(`${CUSTOM_IDS.FIVEM_PENDING}:`);
  if (!isApprove && !isReject && !isPending) return false;

  const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
  if (!isStaffMember(interaction.member as GuildMember | null, settings)) {
    await interaction.reply({ content: '❌ Chỉ Staff/Admin mới có thể duyệt hồ sơ FiveM RP.', flags: MessageFlags.Ephemeral });
    return true;
  }

  const subId = Number(interaction.customId.split(':').pop());

  if (isReject) {
    const modal = new ModalBuilder()
      .setCustomId(`${CUSTOM_IDS.FIVEM_REJECT_MODAL}:${subId}`)
      .setTitle('❌ Lý Do Từ Chối Hồ Sơ FiveM RP');
    modal.addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId('fm_reject_reason')
          .setLabel('Lý do từ chối')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setMaxLength(500),
      ),
    );
    await interaction.showModal(modal);
    return true;
  }

  await interaction.deferUpdate();
  const status = isApprove ? 'APPROVED' : 'UNDER_REVIEW';
  const updated = await ctx.prisma.fiveMSubmission.update({
    where: { id: subId },
    data: { status, reviewerId: interaction.user.id, reviewedAt: new Date() },
  });

  const fmCfg = getFiveMConfig(settings);
  if (isApprove) {
    const roleMap: Partial<Record<FiveMSubmissionType, string | null>> = {
      WHITELIST: fmCfg.whitelistRoleId,
      LSPD: fmCfg.lspdRoleId,
      EMS: fmCfg.emsRoleId,
      FIVEM_STAFF: fmCfg.staffRoleId,
    };
    const rewardRoleId = roleMap[updated.type as FiveMSubmissionType];
    if (rewardRoleId) {
      const role = interaction.guild.roles.cache.get(rewardRoleId);
      const member = await interaction.guild.members.fetch(updated.applicantId).catch(() => null);
      if (role && member && validateRoleManageable(interaction.guild, role).ok) {
        await member.roles.add(role, `FiveM RP ${updated.submissionCode} approved`).catch(() => null);
      }
    }

    // Dispatch optional external FiveM API event
    if (updated.type === 'WHITELIST' || updated.type === 'CHARACTER_REG' || updated.type === 'BAN_APPEAL') {
      const eventName =
        updated.type === 'WHITELIST'
          ? 'WHITELIST_APPROVED'
          : updated.type === 'CHARACTER_REG'
            ? 'CHARACTER_APPROVED'
            : 'BAN_APPEAL_APPROVED';
      await fivemAdapter.dispatchEvent(
        {
          event: eventName,
          guildId: interaction.guildId,
          discordUserId: updated.applicantId,
          submissionCode: updated.submissionCode,
          payload: safeJsonParse(updated.payloadJson, {}),
        },
        fmCfg.apiUrl,
      );
    }

    const user = await ctx.client.users.fetch(updated.applicantId).catch(() => null);
    if (user) {
      await user.send({
        embeds: [
          createBrandEmbed(settings, {
            colorType: 'success',
            title: `✅ FIVEM RP – HỒ SƠ ${updated.submissionCode} ĐÃ ĐƯỢC DUYỆT`,
            description: `Chúc mừng! Hồ sơ **${updated.title}** của bạn đã được duyệt bởi <@${interaction.user.id}>.`,
          }),
        ],
      }).catch(() => null);
    }
  }

  await interaction.editReply({
    embeds: [buildFiveMSubmissionEmbed(settings, updated)],
    components: [buildFiveMReviewButtons(updated.id, isApprove)],
  });

  return true;
}
