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
import { Application, PrismaClient } from '@prisma/client';
import { APPLICATION_STATUS, CUSTOM_IDS } from '../../config/constants';
import { ensureUser, nextSequence } from '../../database/prisma';
import { ensureGuildDefaults, getOrCreateSettings } from '../../services/settingsService';
import { registerPanelBuilder } from '../../services/panelService';
import { createBrandEmbed } from '../../utils/brand';
import { asMessagePayload, buildStudioCard } from '../../utils/componentsV2';
import { isRecruitmentStaff, validateRoleManageable } from '../../utils/permissions';
import { formatDateTimeVN } from '../../utils/time';
import { slugify, truncate } from '../../utils/format';
import { dispatchSystemLog } from '../logging/loggingService';
import { recordStaffActivity } from '../staff/staffService';
import { BotContext } from '../../types/discord';

export async function getRecruitmentPositions(prisma: PrismaClient, guildId: string, onlyEnabled = true) {
  let positions = await prisma.recruitmentPosition.findMany({
    where: { guildId, ...(onlyEnabled ? { enabled: true } : {}) },
    orderBy: { id: 'asc' },
  });
  if (positions.length === 0) {
    await ensureGuildDefaults(prisma, guildId);
    positions = await prisma.recruitmentPosition.findMany({
      where: { guildId, ...(onlyEnabled ? { enabled: true } : {}) },
      orderBy: { id: 'asc' },
    });
  }
  return positions;
}

export async function buildRecruitmentPanelPayload(
  prisma: PrismaClient,
  guildId: string,
): Promise<MessageCreateOptions> {
  const settings = await getOrCreateSettings(prisma, guildId);
  const positions = await getRecruitmentPositions(prisma, guildId, true);

  const posLines = positions.map((p) => `• **${p.name}**${p.description ? ` — *${p.description}*` : ''}`);
  const actionRows: Array<ActionRowBuilder<StringSelectMenuBuilder> | ActionRowBuilder<ButtonBuilder>> = [];

  if (positions.length > 0) {
    const select = new StringSelectMenuBuilder()
      .setCustomId(CUSTOM_IDS.RECRUITMENT_POSITION_SELECT)
      .setPlaceholder('🎯 Chọn vị trí ứng tuyển (mở biểu mẫu ngay)...')
      .addOptions(
        positions.slice(0, 25).map((p) => ({
          label: truncate(p.name, 100),
          value: p.key,
          description: truncate(p.description || 'Ứng tuyển vị trí này', 100),
          emoji: '📝',
        })),
      );
    actionRows.push(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select));
  }

  actionRows.push(
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(CUSTOM_IDS.RECRUITMENT_APPLY)
        .setLabel('📝 APPLY NOW')
        .setStyle(ButtonStyle.Primary),
    ),
  );

  const card = await buildStudioCard({
    settings,
    title: `👥 ${settings.storeName.toUpperCase()} – RECRUITMENT`,
    subtitle: '> 📝 **Tuyển dụng nhân sự chính thức**',
    description: [
      `Bạn muốn trở thành thành viên của **${settings.storeName}**?`,
      'Hãy gửi đơn ứng tuyển và chờ đội ngũ quản trị xét duyệt.',
      '',
      '**📌 Các vị trí đang tuyển dụng:**',
      ...posLines,
    ].join('\n'),
    ansiLines: [
      `\u001b[1;34m[+] OPEN ROLES:\u001b[0m \u001b[1;37m${positions.length} vị trí đang mở tuyển\u001b[0m`,
    ],
    bannerType: 'store',
    actionRows,
    footer: `${settings.storeName} • Official Recruitment Center`,
  });

  return asMessagePayload(card);
}

export function registerRecruitmentPanel(): void {
  registerPanelBuilder('RECRUITMENT', async (prisma, guildId) => buildRecruitmentPanelPayload(prisma, guildId));
}

function buildApplicationModal(positionDefault?: string, positionKey?: string): ModalBuilder {
  const modal = new ModalBuilder()
    .setCustomId(positionKey ? `${CUSTOM_IDS.RECRUITMENT_MODAL}:${positionKey}` : CUSTOM_IDS.RECRUITMENT_MODAL)
    .setTitle('📝 Đơn Ứng Tuyển – AngelOfBKM');

  const ageInput = new TextInputBuilder()
    .setCustomId('app_age')
    .setLabel('Tuổi của bạn / Age')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('VD: 20')
    .setRequired(true)
    .setMaxLength(10);

  const posInput = new TextInputBuilder()
    .setCustomId('app_position')
    .setLabel('Vị trí ứng tuyển / Position')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('Support Staff / Moderator / Developer / Store Staff')
    .setRequired(true)
    .setMaxLength(80);
  if (positionDefault) posInput.setValue(positionDefault);

  const expInput = new TextInputBuilder()
    .setCustomId('app_experience')
    .setLabel('Kinh nghiệm làm việc / Experience')
    .setStyle(TextInputStyle.Paragraph)
    .setPlaceholder('Trình bày kinh nghiệm trước đây (server Discord, hỗ trợ khách hàng, lập trình...)')
    .setRequired(true)
    .setMaxLength(1000);

  const skillsInput = new TextInputBuilder()
    .setCustomId('app_skills')
    .setLabel('Kỹ năng nổi bật / Skills')
    .setStyle(TextInputStyle.Paragraph)
    .setPlaceholder('Giao tiếp, xử lý tình huống, FiveM, TypeScript, thiết kế...')
    .setRequired(true)
    .setMaxLength(800);

  const reasonInput = new TextInputBuilder()
    .setCustomId('app_reason')
    .setLabel('Lý do ứng tuyển / Reason for Applying')
    .setStyle(TextInputStyle.Paragraph)
    .setPlaceholder('Tại sao bạn muốn đồng hành cùng AngelOfBKM Store?')
    .setRequired(true)
    .setMaxLength(1000);

  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(ageInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(posInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(expInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(skillsInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(reasonInput),
  );

  return modal;
}

export async function createRecruitmentApplication(
  prisma: PrismaClient,
  input: {
    guildId: string;
    user: { id: string; username: string; displayName?: string | null; avatarUrl?: string | null };
    age: string;
    positionKey?: string;
    positionName: string;
    experience: string;
    skills: string;
    reason: string;
  },
): Promise<Application> {
  const existingPending = await prisma.application.findFirst({
    where: {
      guildId: input.guildId,
      applicantId: input.user.id,
      status: { in: [APPLICATION_STATUS.PENDING, APPLICATION_STATUS.UNDER_REVIEW] },
    },
  });
  if (existingPending) {
    throw new Error(`Bạn đã có đơn ứng tuyển \`${existingPending.applicationCode}\` đang chờ xét duyệt.`);
  }

  return prisma.$transaction(async (tx) => {
    await ensureUser(tx, input.user);
    const seq = await nextSequence(tx, `APP:${input.guildId}`);
    const applicationCode = `APP-${String(seq).padStart(4, '0')}`;
    const resolvedKey = input.positionKey || slugify(input.positionName) || 'custom';

    return tx.application.create({
      data: {
        applicationCode,
        guildId: input.guildId,
        applicantId: input.user.id,
        discordUsername: input.user.username,
        age: input.age.trim(),
        positionKey: resolvedKey,
        positionName: input.positionName.trim(),
        experience: input.experience.trim(),
        skills: input.skills.trim(),
        reason: input.reason.trim(),
        status: APPLICATION_STATUS.PENDING,
      },
    });
  });
}

export function buildApplicationReviewButtons(appId: number, disabled = false): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${CUSTOM_IDS.RECRUITMENT_APPROVE}:${appId}`)
      .setLabel('✅ Approve')
      .setStyle(ButtonStyle.Success)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`${CUSTOM_IDS.RECRUITMENT_REJECT}:${appId}`)
      .setLabel('❌ Reject')
      .setStyle(ButtonStyle.Danger)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`${CUSTOM_IDS.RECRUITMENT_PENDING}:${appId}`)
      .setLabel('⏳ Pending')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
  );
}

export function buildApplicationEmbed(
  settings: Awaited<ReturnType<typeof getOrCreateSettings>>,
  app: Application,
) {
  const statusMap: Record<string, { label: string; color: 'warning' | 'primary' | 'success' | 'danger' }> = {
    PENDING: { label: '🟡 PENDING (Chờ xét duyệt)', color: 'warning' },
    UNDER_REVIEW: { label: '⏳ PENDING / UNDER REVIEW', color: 'primary' },
    APPROVED: { label: '✅ APPROVED (Đã chấp nhận)', color: 'success' },
    REJECTED: { label: '❌ REJECTED (Đã từ chối)', color: 'danger' },
  };
  const st = statusMap[app.status] || statusMap.PENDING;

  const embed = createBrandEmbed(settings, {
    colorType: st.color,
    title: `📋 ĐƠN ỨNG TUYỂN – ${app.applicationCode}`,
    description: `Trạng thái: **${st.label}**`,
  }).addFields(
    { name: '👤 Discord Username', value: `${app.discordUsername} (<@${app.applicantId}>)`, inline: true },
    { name: '🆔 Discord ID', value: `\`${app.applicantId}\``, inline: true },
    { name: '🎂 Tuổi / Age', value: app.age, inline: true },
    { name: '🎯 Vị trí / Position', value: `**${app.positionName}**`, inline: true },
    { name: '📅 Thời gian nộp', value: formatDateTimeVN(app.createdAt), inline: true },
    { name: '💼 Kinh nghiệm / Experience', value: truncate(app.experience, 1024), inline: false },
    { name: '🛠️ Kỹ năng / Skills', value: truncate(app.skills, 1024), inline: false },
    { name: '💡 Lý do ứng tuyển / Reason', value: truncate(app.reason, 1024), inline: false },
  );

  if (app.reviewerId) {
    embed.addFields(
      { name: '⚖️ Người duyệt', value: `<@${app.reviewerId}>`, inline: true },
      { name: '🕒 Thời gian duyệt', value: app.reviewedAt ? formatDateTimeVN(app.reviewedAt) : 'N/A', inline: true },
    );
  }
  if (app.reviewNote) {
    embed.addFields({ name: '📝 Ghi chú / Lý do', value: app.reviewNote, inline: false });
  }
  return embed;
}

export async function reviewRecruitmentApplication(
  prisma: PrismaClient,
  input: {
    applicationId: number;
    status: 'APPROVED' | 'REJECTED' | 'UNDER_REVIEW';
    reviewerId: string;
    note?: string;
  },
): Promise<{ app: Application; rewardRoleId: string | null }> {
  const existing = await prisma.application.findUnique({ where: { id: input.applicationId } });
  if (!existing) throw new Error('Không tìm thấy đơn ứng tuyển.');

  if ((existing.status === 'APPROVED' || existing.status === 'REJECTED') && input.status !== existing.status) {
    throw new Error(`Đơn \`${existing.applicationCode}\` đã được xử lý (${existing.status}) trước đó.`);
  }

  const updated = await prisma.application.update({
    where: { id: existing.id },
    data: {
      status: input.status,
      reviewerId: input.reviewerId,
      reviewNote: input.note || null,
      reviewedAt: new Date(),
    },
  });

  const pos = await prisma.recruitmentPosition.findFirst({
    where: {
      guildId: existing.guildId,
      OR: [{ key: existing.positionKey }, { name: existing.positionName }],
    },
  });

  await recordStaffActivity(prisma, {
    guildId: existing.guildId,
    staffUserId: input.reviewerId,
    actionType: 'APP_REVIEW',
    targetId: existing.applicantId,
    details: `${input.status} đơn ứng tuyển ${existing.applicationCode} (${existing.positionName})${input.note ? ` - ${input.note}` : ''}`,
  });

  return { app: updated, rewardRoleId: pos?.roleId || null };
}

export async function handleRecruitmentSelect(
  interaction: StringSelectMenuInteraction,
  ctx: BotContext,
): Promise<boolean> {
  if (interaction.customId !== CUSTOM_IDS.RECRUITMENT_POSITION_SELECT) return false;
  if (!interaction.guildId) return true;

  const key = interaction.values[0];
  const pos = await ctx.prisma.recruitmentPosition.findUnique({
    where: { guildId_key: { guildId: interaction.guildId, key } },
  });

  await interaction.showModal(buildApplicationModal(pos?.name || key, key));
  return true;
}

export async function handleRecruitmentButton(
  interaction: ButtonInteraction,
  ctx: BotContext,
): Promise<boolean> {
  if (!interaction.guild || !interaction.guildId) return false;

  if (interaction.customId === CUSTOM_IDS.RECRUITMENT_APPLY) {
    await interaction.showModal(buildApplicationModal());
    return true;
  }

  const isApprove = interaction.customId.startsWith(`${CUSTOM_IDS.RECRUITMENT_APPROVE}:`);
  const isReject = interaction.customId.startsWith(`${CUSTOM_IDS.RECRUITMENT_REJECT}:`);
  const isPending = interaction.customId.startsWith(`${CUSTOM_IDS.RECRUITMENT_PENDING}:`);
  if (!isApprove && !isReject && !isPending) return false;

  const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
  if (!isRecruitmentStaff(interaction.member as GuildMember | null, settings)) {
    await interaction.reply({
      content: '❌ Chỉ nhân sự Tuyển dụng hoặc Quản trị viên mới có quyền xét duyệt đơn.',
      flags: MessageFlags.Ephemeral,
    });
    return true;
  }

  const appId = Number(interaction.customId.split(':').pop());

  if (isReject) {
    const modal = new ModalBuilder()
      .setCustomId(`${CUSTOM_IDS.RECRUITMENT_REJECT_MODAL}:${appId}`)
      .setTitle('❌ Lý Do Từ Chối Đơn Ứng Tuyển');
    const reasonInput = new TextInputBuilder()
      .setCustomId('reject_reason')
      .setLabel('Lý do từ chối / Rejection Reason')
      .setStyle(TextInputStyle.Paragraph)
      .setPlaceholder('VD: Chưa đủ kinh nghiệm yêu cầu cho vị trí này...')
      .setRequired(true)
      .setMaxLength(500);
    modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(reasonInput));
    await interaction.showModal(modal);
    return true;
  }

  await interaction.deferUpdate();

  try {
    const targetStatus = isApprove ? 'APPROVED' : 'UNDER_REVIEW';
    const { app, rewardRoleId } = await reviewRecruitmentApplication(ctx.prisma, {
      applicationId: appId,
      status: targetStatus,
      reviewerId: interaction.user.id,
    });

    let roleResultNote = '';
    if (isApprove) {
      const assignRoleId = rewardRoleId || settings.defaultStaffRoleId;
      if (assignRoleId) {
        const role = interaction.guild.roles.cache.get(assignRoleId);
        const applicantMember = await interaction.guild.members.fetch(app.applicantId).catch(() => null);
        if (role && applicantMember && validateRoleManageable(interaction.guild, role).ok) {
          await applicantMember.roles.add(role, `Application ${app.applicationCode} approved`).catch(() => null);
          roleResultNote = `\n🎭 Đã tự động cấp role: <@&${role.id}>`;
        }
      }

      // Notify applicant via DM
      const applicantUser = await ctx.client.users.fetch(app.applicantId).catch(() => null);
      if (applicantUser) {
        await applicantUser
          .send({
            embeds: [
              createBrandEmbed(settings, {
                colorType: 'success',
                title: `🎉 CHÚC MỪNG! ĐƠN ỨNG TUYỂN ${app.applicationCode} ĐÃ ĐƯỢC DUYỆT`,
                description: `Chào mừng bạn gia nhập đội ngũ **${settings.storeName}** ở vị trí **${app.positionName}**!\n\nNgười xét duyệt: <@${interaction.user.id}>\nThời gian: ${formatDateTimeVN(app.reviewedAt || new Date())}`,
              }),
            ],
          })
          .catch(() => null);
      }
    }

    const updatedEmbed = buildApplicationEmbed(settings, app);
    await interaction.editReply({
      embeds: [updatedEmbed],
      components: [buildApplicationReviewButtons(app.id, isApprove)],
    });

    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      category: 'RECRUITMENT_LOG',
      action: isApprove ? 'APPLICATION_APPROVED' : 'APPLICATION_MARKED_PENDING',
      actorId: interaction.user.id,
      targetId: app.applicantId,
      channelId: interaction.channelId,
      description: `Đơn \`${app.applicationCode}\` (${app.positionName}) → **${app.status}**.${roleResultNote}`,
    });
  } catch (err) {
    await interaction.followUp({
      content: `❌ ${err instanceof Error ? err.message : String(err)}`,
      flags: MessageFlags.Ephemeral,
    });
  }

  return true;
}

export async function handleRecruitmentModal(
  interaction: ModalSubmitInteraction,
  ctx: BotContext,
): Promise<boolean> {
  if (!interaction.guild || !interaction.guildId) return false;

  // 1. Application submission modal
  if (
    interaction.customId === CUSTOM_IDS.RECRUITMENT_MODAL ||
    interaction.customId.startsWith(`${CUSTOM_IDS.RECRUITMENT_MODAL}:`)
  ) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const posKeyFromId = interaction.customId.includes(':')
      ? interaction.customId.slice(CUSTOM_IDS.RECRUITMENT_MODAL.length + 1)
      : undefined;

    try {
      const app = await createRecruitmentApplication(ctx.prisma, {
        guildId: interaction.guildId,
        user: {
          id: interaction.user.id,
          username: interaction.user.tag || interaction.user.username,
          displayName: interaction.user.displayName,
          avatarUrl: interaction.user.displayAvatarURL(),
        },
        age: interaction.fields.getTextInputValue('app_age'),
        positionKey: posKeyFromId,
        positionName: interaction.fields.getTextInputValue('app_position'),
        experience: interaction.fields.getTextInputValue('app_experience'),
        skills: interaction.fields.getTextInputValue('app_skills'),
        reason: interaction.fields.getTextInputValue('app_reason'),
      });

      const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
      const reviewEmbed = buildApplicationEmbed(settings, app);

      if (settings.recruitmentReviewChannelId) {
        const ch = await ctx.client.channels.fetch(settings.recruitmentReviewChannelId).catch(() => null);
        if (ch && ch.isTextBased() && 'send' in ch) {
          const sent = await (ch as TextChannel).send({
            embeds: [reviewEmbed],
            components: [buildApplicationReviewButtons(app.id)],
          });
          await ctx.prisma.application.update({
            where: { id: app.id },
            data: { reviewMessageId: sent.id, reviewChannelId: ch.id },
          });
        }
      }

      await dispatchSystemLog(ctx.prisma, ctx.client, {
        guildId: interaction.guildId,
        category: 'RECRUITMENT_LOG',
        action: 'APPLICATION_SUBMITTED',
        actorId: interaction.user.id,
        description: `<@${interaction.user.id}> đã nộp đơn ứng tuyển \`${app.applicationCode}\` cho vị trí **${app.positionName}**.`,
      });

      await interaction.editReply(
        `✅ Đơn ứng tuyển **${app.applicationCode}** cho vị trí **${app.positionName}** đã được gửi thành công! Đội ngũ quản trị sẽ xét duyệt và thông báo qua tin nhắn riêng (DM).`,
      );
    } catch (err) {
      await interaction.editReply(`❌ ${err instanceof Error ? err.message : String(err)}`);
    }
    return true;
  }

  // 2. Rejection reason modal
  if (interaction.customId.startsWith(`${CUSTOM_IDS.RECRUITMENT_REJECT_MODAL}:`)) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const appId = Number(interaction.customId.slice(CUSTOM_IDS.RECRUITMENT_REJECT_MODAL.length + 1));
    const reason = interaction.fields.getTextInputValue('reject_reason').trim();
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);

    try {
      const { app } = await reviewRecruitmentApplication(ctx.prisma, {
        applicationId: appId,
        status: 'REJECTED',
        reviewerId: interaction.user.id,
        note: reason,
      });

      if (app.reviewChannelId && app.reviewMessageId) {
        const ch = await ctx.client.channels.fetch(app.reviewChannelId).catch(() => null);
        if (ch && ch.isTextBased()) {
          const msg = await (ch as TextChannel).messages.fetch(app.reviewMessageId).catch(() => null);
          if (msg) {
            await msg
              .edit({
                embeds: [buildApplicationEmbed(settings, app)],
                components: [buildApplicationReviewButtons(app.id, true)],
              })
              .catch(() => null);
          }
        }
      }

      const applicantUser = await ctx.client.users.fetch(app.applicantId).catch(() => null);
      if (applicantUser) {
        await applicantUser
          .send({
            embeds: [
              createBrandEmbed(settings, {
                colorType: 'danger',
                title: `❌ KẾT QUẢ ĐƠN ỨNG TUYỂN – ${app.applicationCode}`,
                description: `Cảm ơn bạn đã ứng tuyển vị trí **${app.positionName}** tại **${settings.storeName}**.\n\nRất tiếc đơn ứng tuyển của bạn chưa được chấp nhận lần này.\n\n📝 **Lý do:** ${reason}`,
              }),
            ],
          })
          .catch(() => null);
      }

      await dispatchSystemLog(ctx.prisma, ctx.client, {
        guildId: interaction.guildId,
        category: 'RECRUITMENT_LOG',
        action: 'APPLICATION_REJECTED',
        actorId: interaction.user.id,
        targetId: app.applicantId,
        description: `Từ chối đơn \`${app.applicationCode}\` (${app.positionName}). Lý do: ${reason}`,
      });

      await interaction.editReply(`✅ Đã từ chối đơn \`${app.applicationCode}\` và gửi thông báo tới ứng viên.`);
    } catch (err) {
      await interaction.editReply(`❌ ${err instanceof Error ? err.message : String(err)}`);
    }
    return true;
  }

  return false;
}
