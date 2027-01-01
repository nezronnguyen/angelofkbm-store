import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonInteraction,
  ButtonStyle,
  CategoryChannel,
  ChannelType,
  ContainerBuilder,
  GuildMember,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  Message,
  MessageCreateOptions,
  MessageFlags,
  ModalBuilder,
  ModalSubmitInteraction,
  OverwriteResolvable,
  PermissionFlagsBits,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  StringSelectMenuInteraction,
  TextChannel,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
  ThumbnailBuilder,
  UserSelectMenuBuilder,
  UserSelectMenuInteraction,
} from 'discord.js';
import { BotSettings, PrismaClient, Ticket, TicketCategoryConfig } from '@prisma/client';
import { CUSTOM_IDS, TICKET_STATUS } from '../../config/constants';
import { env } from '../../config/env';
import { ensureUser, nextSequence } from '../../database/prisma';
import { getOrCreateSettings, getTicketCategories } from '../../services/settingsService';
import { registerPanelBuilder } from '../../services/panelService';
import { createBrandEmbed } from '../../utils/brand';
import { asEditReplyPayload, asMessagePayload, buildStudioCard } from '../../utils/componentsV2';
import { getRoleIds, isAdminMember, isStaffMember } from '../../utils/permissions';
import { formatDateTimeVN } from '../../utils/time';
import { isValidHttpUrl, truncate } from '../../utils/format';
import { logger } from '../../utils/logger';
import { dispatchSystemLog } from '../logging/loggingService';
import { recordStaffActivity } from '../staff/staffService';
import { buildPurchaseSelectorMessage } from '../orders/orderService';
import { fetchAllChannelMessages, saveTranscriptFile } from './transcriptService';
import { BotContext } from '../../types/discord';

// In-memory lock to prevent race conditions when a user clicks ticket creation twice rapidly
const ticketCreationLocks = new Set<string>();

async function fetchImageAttachment(
  url: string,
  baseName: string,
): Promise<{ attachment: AttachmentBuilder; refUrl: string } | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || 'image/png';
    const ext = contentType.includes('gif')
      ? 'gif'
      : contentType.includes('webp')
        ? 'webp'
        : contentType.includes('jpeg') || contentType.includes('jpg')
          ? 'jpg'
          : 'png';
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0 || buf.length > 8 * 1024 * 1024) return null;
    const filename = `${baseName}.${ext}`;
    return {
      attachment: new AttachmentBuilder(buf, { name: filename }),
      refUrl: `attachment://${filename}`,
    };
  } catch {
    return null;
  }
}

export async function buildTicketPanelPayload(
  prisma: PrismaClient,
  guildId: string,
): Promise<MessageCreateOptions> {
  const settings = await getOrCreateSettings(prisma, guildId);
  const categories = await getTicketCategories(prisma, guildId, true);

  const rawLogoUrl = isValidHttpUrl(settings.storeLogoUrl) ? settings.storeLogoUrl! : null;
  const rawBannerUrl = isValidHttpUrl(settings.ticketBannerUrl)
    ? settings.ticketBannerUrl!
    : isValidHttpUrl(settings.storeBannerUrl)
      ? settings.storeBannerUrl!
      : null;

  const files: AttachmentBuilder[] = [];
  let logoRefUrl: string | null = rawLogoUrl;
  let bannerRefUrl: string | null = rawBannerUrl;

  // Upload logo & banner directly as message attachments so they always render and never expire
  if (rawLogoUrl) {
    const uploaded = await fetchImageAttachment(rawLogoUrl, 'store-logo');
    if (uploaded) {
      files.push(uploaded.attachment);
      logoRefUrl = uploaded.refUrl;
    }
  }
  if (rawBannerUrl) {
    const uploaded = await fetchImageAttachment(rawBannerUrl, 'ticket-banner');
    if (uploaded) {
      files.push(uploaded.attachment);
      bannerRefUrl = uploaded.refUrl;
    }
  }

  const brandShort = settings.storeName.replace(/\s+(Store|Studio)$/i, '').trim().toUpperCase() || 'ANGELOFBKM';

  const container = new ContainerBuilder();

  // 1. Top Header Section (Title + Subtitle on left, Square Logo Thumbnail on right)
  const headerText = new TextDisplayBuilder().setContent(
    `## 🛒 ${brandShort} TICKET\n> 🎫 \`-\` **Choose an option below**`,
  );

  if (logoRefUrl) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(headerText)
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(logoRefUrl).setDescription(`${settings.storeName} Logo`)),
    );
  } else {
    container.addTextDisplayComponents(headerText);
  }

  // 2. Thin Divider
  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
  );

  // 3. ANSI Styled Info Box (matching premium studio card design)
  const ansiBox = [
    '```ansi',
    '\u001b[1;34m[+] SERVICES:\u001b[0m \u001b[1;37m24/24\u001b[0m',
    '```',
  ].join('\n');
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(ansiBox));

  // 4. Full-width Rounded Banner Gallery (when configured)
  if (bannerRefUrl) {
    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    );
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL(bannerRefUrl).setDescription(`${settings.storeName} Ticket Banner`),
      ),
    );
  }

  // 5. Integrated Select Menu inside the bottom of the card
  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId(CUSTOM_IDS.TICKET_CREATE_SELECT)
    .setPlaceholder('Choose a ticket... | Chọn loại ticket...')
    .addOptions(
      categories.slice(0, 25).map((c) => ({
        label: truncate(c.label, 100),
        value: c.key,
        emoji: c.emoji,
        description: truncate(c.description || 'Mở ticket hỗ trợ riêng tư', 100),
      })),
    );

  container.addActionRowComponents(
    new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(selectMenu),
  );

  return {
    flags: MessageFlags.IsComponentsV2,
    components: [container],
    ...(files.length > 0 ? { files } : {}),
  };
}

export function registerTicketPanel(): void {
  registerPanelBuilder('TICKET', async (prisma, guildId) => buildTicketPanelPayload(prisma, guildId));
}

export function buildTicketActionButtons(status: string): ActionRowBuilder<ButtonBuilder>[] {
  const isClosed = status === TICKET_STATUS.CLOSED;

  const row1 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(CUSTOM_IDS.TICKET_CLOSE)
      .setLabel('🔒 Close Ticket')
      .setStyle(ButtonStyle.Danger)
      .setDisabled(isClosed),
    new ButtonBuilder()
      .setCustomId(CUSTOM_IDS.TICKET_REOPEN)
      .setLabel('🔓 Reopen Ticket')
      .setStyle(ButtonStyle.Success)
      .setDisabled(!isClosed),
    new ButtonBuilder()
      .setCustomId(CUSTOM_IDS.TICKET_CLAIM)
      .setLabel('👨‍💻 Claim Ticket')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(isClosed),
    new ButtonBuilder()
      .setCustomId(CUSTOM_IDS.TICKET_ADD_MEMBER)
      .setLabel('👥 Add Member')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(isClosed),
    new ButtonBuilder()
      .setCustomId(CUSTOM_IDS.TICKET_REMOVE_MEMBER)
      .setLabel('➖ Remove Member')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(isClosed),
  );

  const row2 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(CUSTOM_IDS.TICKET_TRANSCRIPT)
      .setLabel('📄 Generate Transcript')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(CUSTOM_IDS.TICKET_DELETE)
      .setLabel('🗑️ Delete Ticket')
      .setStyle(ButtonStyle.Danger),
  );

  return [row1, row2];
}

export function messageHasCustomId(msg: Message, targetCustomId: string): boolean {
  const walk = (comps: readonly unknown[]): boolean => {
    for (const c of comps) {
      if (!c || typeof c !== 'object') continue;
      const obj = c as { customId?: string; components?: readonly unknown[] };
      if (obj.customId === targetCustomId) return true;
      if (Array.isArray(obj.components) && walk(obj.components)) return true;
    }
    return false;
  };
  return walk(msg.components as readonly unknown[]);
}

/**
 * Builds the inside-ticket Welcome & Management Control Card using Discord Components V2
 * matching the Ticket Panel studio card style.
 */
export async function buildTicketWelcomePayload(
  settings: BotSettings,
  catConfig: Pick<
    TicketCategoryConfig,
    'key' | 'label' | 'emoji' | 'initialEmbedTitle' | 'initialEmbedDesc' | 'pingStaff' | 'staffRoleId'
  >,
  ticket: Ticket,
): Promise<MessageCreateOptions> {
  const rawLogoUrl = isValidHttpUrl(settings.storeLogoUrl) ? settings.storeLogoUrl! : null;
  const rawBannerUrl = isValidHttpUrl(settings.ticketBannerUrl)
    ? settings.ticketBannerUrl!
    : isValidHttpUrl(settings.storeBannerUrl)
      ? settings.storeBannerUrl!
      : null;

  const files: AttachmentBuilder[] = [];
  let logoRefUrl: string | null = rawLogoUrl;
  let bannerRefUrl: string | null = rawBannerUrl;

  if (rawLogoUrl) {
    const uploaded = await fetchImageAttachment(rawLogoUrl, 'store-logo');
    if (uploaded) {
      files.push(uploaded.attachment);
      logoRefUrl = uploaded.refUrl;
    }
  }
  if (rawBannerUrl) {
    const uploaded = await fetchImageAttachment(rawBannerUrl, 'ticket-banner');
    if (uploaded) {
      files.push(uploaded.attachment);
      bannerRefUrl = uploaded.refUrl;
    }
  }

  const mentionLine =
    catConfig.pingStaff && catConfig.staffRoleId
      ? `<@${ticket.creatorId}> | <@&${catConfig.staffRoleId}>`
      : `<@${ticket.creatorId}>`;

  const container = new ContainerBuilder();

  // 1. Header Section (Title + Ticket ID badge on left, Square Logo Thumbnail on right)
  const titleText = catConfig.initialEmbedTitle.replace(/ANGELOFBKM STORE/gi, settings.storeName.toUpperCase());
  const headerText = new TextDisplayBuilder().setContent(
    `## ${titleText}\n> 🎫 \`${ticket.ticketCode}\` • **${catConfig.emoji} ${catConfig.label}**`,
  );

  if (logoRefUrl) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(headerText)
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(logoRefUrl).setDescription(`${settings.storeName} Logo`)),
    );
  } else {
    container.addTextDisplayComponents(headerText);
  }

  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
  );

  // 2. Welcome description + Clean Metadata Block
  const statusAnsi =
    ticket.status === TICKET_STATUS.CLOSED
      ? '\u001b[1;31mCLOSED\u001b[0m'
      : ticket.status === TICKET_STATUS.CLAIMED
        ? '\u001b[1;32mCLAIMED\u001b[0m'
        : '\u001b[1;34mOPEN\u001b[0m';

  const metaLines = [
    catConfig.initialEmbedDesc,
    '',
    `👤 **Người tạo:** <@${ticket.creatorId}>`,
    `👨‍💻 **Nhân viên phụ trách:** ${ticket.claimedById ? `<@${ticket.claimedById}>` : '*Chưa có nhân viên nhận (Unclaimed)*'}`,
    `📅 **Thời gian tạo:** ${formatDateTimeVN(ticket.createdAt)}`,
    '```ansi',
    `\u001b[1;34m[+] TICKET ID:\u001b[0m \u001b[1;37m${ticket.ticketCode}\u001b[0m   \u001b[1;34m[+] STATUS:\u001b[0m ${statusAnsi}`,
    '```',
  ].join('\n');

  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(metaLines));

  // 3. Full-width Rounded Ticket Banner
  if (bannerRefUrl) {
    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    );
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL(bannerRefUrl).setDescription(`${settings.storeName} Ticket Banner`),
      ),
    );
  }

  // 4. All 7 Ticket Management Buttons tucked cleanly inside the Container
  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
  );
  for (const row of buildTicketActionButtons(ticket.status)) {
    container.addActionRowComponents(row);
  }

  return {
    flags: MessageFlags.IsComponentsV2,
    components: [new TextDisplayBuilder().setContent(mentionLine), container],
    ...(files.length > 0 ? { files } : {}),
  };
}

export async function refreshTicketControlMessage(
  msg: Message,
  settings: BotSettings,
  catConfig: TicketCategoryConfig | null,
  ticket: Ticket,
): Promise<void> {
  if (msg.flags?.has(MessageFlags.IsComponentsV2) && catConfig) {
    const updatedPayload = await buildTicketWelcomePayload(settings, catConfig, ticket);
    await msg
      .edit({
        components: updatedPayload.components,
        files: updatedPayload.files,
      })
      .catch(() => null);
  } else {
    await msg.edit({ components: buildTicketActionButtons(ticket.status) }).catch(() => null);
  }
}

function formatDurationVN(totalSeconds: number): string {
  const secs = Math.max(1, Math.floor(totalSeconds));
  const hours = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  const remSecs = secs % 60;
  if (hours > 0) return `${hours} giờ ${mins} phút ${remSecs} giây`;
  if (mins > 0) return `${mins} phút ${remSecs} giây`;
  return `${remSecs} giây`;
}

export async function resolveTicketParentCategory(
  guild: StringSelectMenuInteraction['guild'],
  perCategoryId?: string | null,
): Promise<{ id: string; name: string } | null> {
  if (!guild) return null;
  const candidateId = (perCategoryId || process.env.TICKET_CATEGORY_ID || env.TICKET_CATEGORY_ID || '').trim();
  if (!candidateId) return null;

  const cached = guild.channels.cache.get(candidateId);
  const fetched =
    cached ||
    (typeof guild.channels.fetch === 'function'
      ? await guild.channels.fetch(candidateId).catch(() => null)
      : null);

  if (!fetched || fetched.type !== ChannelType.GuildCategory) {
    logger.warn('Configured Ticket parent category not found or is not a CategoryChannel', {
      guildId: guild.id,
      candidateId,
    });
    return null;
  }

  const categoryChannel = fetched as CategoryChannel;
  const childCount = categoryChannel.children?.cache?.size ?? 0;
  if (childCount >= 50) {
    logger.warn('Configured Ticket parent category reached Discord 50-channel limit', {
      guildId: guild.id,
      categoryId: categoryChannel.id,
      categoryName: categoryChannel.name,
    });
    return null;
  }

  return { id: categoryChannel.id, name: categoryChannel.name };
}

export function formatTicketChannelName(namingFormat: string, key: string, seq: number): string {
  const seqPadded = String(seq).padStart(4, '0');
  const raw = namingFormat.replace('{key}', key).replace('{seq}', seqPadded);
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 95);
}

/**
 * Core ticket creation logic (also directly testable with mocked guild/channels).
 */
export async function handleTicketCreateSelect(
  interaction: StringSelectMenuInteraction,
  ctx: BotContext,
): Promise<boolean> {
  if (interaction.customId !== CUSTOM_IDS.TICKET_CREATE_SELECT) return false;
  if (!interaction.guild || !interaction.guildId) return true;

  const categoryKey = interaction.values[0];
  const lockKey = `${interaction.guildId}:${interaction.user.id}:${categoryKey}`;

  if (ticketCreationLocks.has(lockKey)) {
    await interaction.reply({
      content: '⏳ Yêu cầu mở ticket của bạn đang được xử lý, vui lòng chờ trong giây lát...',
      flags: MessageFlags.Ephemeral,
    });
    return true;
  }

  ticketCreationLocks.add(lockKey);
  try {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const categories = await getTicketCategories(ctx.prisma, interaction.guildId, true);
    const catConfig = categories.find((c) => c.key === categoryKey);

    if (!catConfig) {
      await interaction.editReply('❌ Danh mục ticket này hiện không khả dụng.');
      return true;
    }

    // 1. Check whether user already has an active ticket in this category
    const existingActive = await ctx.prisma.ticket.findFirst({
      where: {
        guildId: interaction.guildId,
        creatorId: interaction.user.id,
        categoryKey,
        status: { in: [TICKET_STATUS.OPEN, TICKET_STATUS.CLAIMED] },
      },
    });

    if (existingActive) {
      // Verify channel still exists; if manually deleted outside bot, mark DELETED so user isn't stuck
      const existingChannel = await interaction.guild.channels.fetch(existingActive.channelId).catch(() => null);
      if (existingChannel) {
        await interaction.editReply(
          `⚠️ Bạn đã có một ticket đang hoạt động trong danh mục **${catConfig.label}**: <#${existingActive.channelId}> (\`${existingActive.ticketCode}\`).`,
        );
        return true;
      } else {
        await ctx.prisma.ticket.update({
          where: { id: existingActive.id },
          data: { status: TICKET_STATUS.DELETED },
        });
      }
    }

    // 2. Reserve atomic sequential ticket number
    const seqNumber = await ctx.prisma.$transaction(async (tx) => {
      await ensureUser(tx, {
        id: interaction.user.id,
        username: interaction.user.username,
        displayName: interaction.user.displayName,
        avatarUrl: interaction.user.displayAvatarURL(),
      });
      return nextSequence(tx, `TICKET:${interaction.guildId}`);
    });

    const channelName = formatTicketChannelName(catConfig.namingFormat, catConfig.key, seqNumber);
    const ticketCode = `${catConfig.key.toUpperCase()}-${String(seqNumber).padStart(4, '0')}`;

    // 3. Build strict private permission overwrites
    const overwrites: OverwriteResolvable[] = [
      {
        id: interaction.guild.id, // @everyone denied
        deny: [PermissionFlagsBits.ViewChannel],
      },
      {
        id: interaction.user.id, // Ticket Creator
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
        ],
      },
    ];

    const meId = interaction.guild.members.me?.id || ctx.client.user?.id;
    if (meId) {
      overwrites.push({
        id: meId,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.ManageMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
        ],
      });
    }

    const staffRolesToGrant = new Set<string>();
    if (catConfig.staffRoleId) staffRolesToGrant.add(catConfig.staffRoleId);
    for (const rid of getRoleIds(settings.staffRoleIdsJson)) {
      if (!catConfig.staffRoleId) staffRolesToGrant.add(rid);
    }

    for (const roleId of staffRolesToGrant) {
      if (interaction.guild.roles.cache.has(roleId)) {
        overwrites.push({
          id: roleId,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.ManageMessages,
          ],
        });
      }
    }

    for (const adminRoleId of getRoleIds(settings.adminRoleIdsJson)) {
      if (interaction.guild.roles.cache.has(adminRoleId)) {
        overwrites.push({
          id: adminRoleId,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.ManageMessages,
            PermissionFlagsBits.ManageChannels,
          ],
        });
      }
    }

    const parentCategory = await resolveTicketParentCategory(interaction.guild, catConfig.discordCategoryId);

    // 4. Create private channel neatly inside the configured hidden Category so tickets never get lost
    const ticketChannel = (await interaction.guild.channels.create({
      name: channelName,
      type: ChannelType.GuildText,
      parent: parentCategory?.id,
      topic: `Ticket ${ticketCode} | Category: ${catConfig.label} | Owner: ${interaction.user.id}`,
      permissionOverwrites: overwrites,
    })) as TextChannel;

    // 5. Save ticket & creator membership to DB
    const ticket = await ctx.prisma.$transaction(async (tx) => {
      const created = await tx.ticket.create({
        data: {
          ticketCode,
          seqNumber,
          guildId: interaction.guildId!,
          channelId: ticketChannel.id,
          categoryKey: catConfig.key,
          creatorId: interaction.user.id,
          status: TICKET_STATUS.OPEN,
        },
      });
      await tx.ticketMember.create({
        data: {
          ticketId: created.id,
          userId: interaction.user.id,
          addedById: interaction.user.id,
          role: 'CREATOR',
        },
      });
      return created;
    });

    // 6. Send Initial Ticket Components V2 Welcome & Control Card
    const welcomePayload = await buildTicketWelcomePayload(settings, catConfig, ticket);
    await ticketChannel.send(welcomePayload);

    // 7. If Purchase Ticket, automatically display Gian Hàng Product Purchase Workflow!
    if (catConfig.key === 'purchase') {
      const purchasePayload = await buildPurchaseSelectorMessage(ctx.prisma, interaction.guildId, undefined, ctx.client);
      await ticketChannel.send(purchasePayload);
    }

    // 8. Notify dedicated private Staff notification channel if configured (includes private Staff Set-Price button for purchase tickets!)
    if (catConfig.notifyChannelId) {
      const notifyCh = await interaction.guild.channels.fetch(catConfig.notifyChannelId).catch(() => null);
      if (notifyCh && notifyCh.isTextBased() && 'send' in notifyCh) {
        const staffAlertComponents =
          catConfig.key === 'purchase'
            ? [
                new ActionRowBuilder<ButtonBuilder>().addComponents(
                  new ButtonBuilder()
                    .setCustomId(`${CUSTOM_IDS.ORDER_STAFF_CREATE_BTN}:${ticket.id}`)
                    .setLabel(`💵 Tạo Đơn & Đặt Giá (${ticket.ticketCode})`)
                    .setStyle(ButtonStyle.Success),
                ),
              ]
            : [];

        const alertCard = await buildStudioCard({
          settings,
          topText: catConfig.staffRoleId ? `<@&${catConfig.staffRoleId}>` : undefined,
          title: `🔔 TICKET MỚI – ${ticket.ticketCode}`,
          subtitle: `> ${catConfig.emoji} **${catConfig.label}**`,
          fields: [
            { label: '👤 **Khách hàng**', value: `<@${interaction.user.id}>` },
            { label: '💬 **Kênh Ticket**', value: `<#${ticketChannel.id}>` },
          ],
          actionRows: staffAlertComponents,
        });
        await (notifyCh as TextChannel).send(asMessagePayload(alertCard));
      }
    }

    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      category: 'TICKET_LOG',
      action: 'TICKET_CREATED',
      accentColor: 0x3b82f6,
      title: `🎫 LOG MỞ TICKET – ${ticket.ticketCode}`,
      actorId: interaction.user.id,
      targetId: interaction.user.id,
      channelId: ticketChannel.id,
      description: `Khách hàng <@${interaction.user.id}> vừa tạo ticket **${ticket.ticketCode}** (${catConfig.emoji} **${catConfig.label}**).`,
      fields: [
        { name: '🎫 Mã Ticket', value: `\`${ticket.ticketCode}\``, inline: true },
        { name: '📁 Danh mục Ticket', value: `${catConfig.emoji} ${catConfig.label}`, inline: true },
        {
          name: '🗂️ Danh mục lưu (Category)',
          value: parentCategory ? `**${parentCategory.name}** (\`${parentCategory.id}\`)` : 'Chưa gắn danh mục ẩn',
          inline: true,
        },
        { name: '💬 Tên kênh', value: `\`#${ticketChannel.name}\` (<#${ticketChannel.id}>)`, inline: true },
      ],
    });

    await interaction.editReply(`✅ Ticket của bạn đã được tạo thành công: <#${ticketChannel.id}> (\`${ticket.ticketCode}\`)`);
  } catch (err) {
    logger.error('Ticket creation failed', err);
    await interaction.editReply(`❌ Không thể tạo ticket: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    ticketCreationLocks.delete(lockKey);
  }

  return true;
}

/**
 * Handles all 7 persistent ticket control buttons.
 */
export async function handleTicketButtonInteraction(
  interaction: ButtonInteraction,
  ctx: BotContext,
): Promise<boolean> {
  const id = interaction.customId;
  const ticketButtonIds: string[] = [
    CUSTOM_IDS.TICKET_CLOSE,
    CUSTOM_IDS.TICKET_REOPEN,
    CUSTOM_IDS.TICKET_ADD_MEMBER,
    CUSTOM_IDS.TICKET_REMOVE_MEMBER,
    CUSTOM_IDS.TICKET_CLAIM,
    CUSTOM_IDS.TICKET_TRANSCRIPT,
    CUSTOM_IDS.TICKET_DELETE,
    CUSTOM_IDS.TICKET_DELETE_CONFIRM,
    CUSTOM_IDS.TICKET_DELETE_CANCEL,
  ];
  if (!ticketButtonIds.includes(id)) return false;
  if (!interaction.guild || !interaction.guildId) return true;

  const ticket = await ctx.prisma.ticket.findUnique({
    where: { channelId: interaction.channelId },
    include: { creator: true, claimer: true, members: { include: { user: true } } },
  });

  if (!ticket) {
    await interaction.reply({ content: '❌ Kênh này không phải là một Ticket hợp lệ trong cơ sở dữ liệu.', flags: MessageFlags.Ephemeral });
    return true;
  }

  const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
  const catConfig = await ctx.prisma.ticketCategoryConfig.findUnique({
    where: { guildId_key: { guildId: interaction.guildId, key: ticket.categoryKey } },
  });
  const member =
    (interaction.member as GuildMember | null) ||
    (await interaction.guild.members.fetch(interaction.user.id).catch(() => null));
  const admin = isAdminMember(member, settings);
  const staff = isStaffMember(member, settings, catConfig?.staffRoleId);

  // Strictly restrict ALL ticket control buttons to configured category Staff / Staff / Admin roles
  if (!staff) {
    const roleHint = catConfig?.staffRoleId
      ? `<@&${catConfig.staffRoleId}>`
      : 'Staff / Admin đã được cấu hình';
    await interaction.reply({
      content: `❌ Chỉ role được setup (${roleHint}) mới có quyền bấm các nút quản lý ticket này.`,
      flags: MessageFlags.Ephemeral,
    });
    return true;
  }

  // --- CLOSE TICKET (opens Modal for closing reason) ---
  if (id === CUSTOM_IDS.TICKET_CLOSE) {
    if (ticket.status === TICKET_STATUS.CLOSED) {
      await interaction.reply({ content: 'ℹ️ Ticket này đã được đóng trước đó.', flags: MessageFlags.Ephemeral });
      return true;
    }

    const modal = new ModalBuilder()
      .setCustomId(CUSTOM_IDS.TICKET_CLOSE_MODAL)
      .setTitle(`Đóng Ticket ${ticket.ticketCode}`);

    const reasonInput = new TextInputBuilder()
      .setCustomId('close_reason')
      .setLabel('Lý do đóng ticket / Closing Reason')
      .setStyle(TextInputStyle.Paragraph)
      .setPlaceholder('VD: Đã hoàn tất hỗ trợ / Đã bàn giao sản phẩm thành công...')
      .setRequired(true)
      .setMaxLength(500);

    modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(reasonInput));
    await interaction.showModal(modal);
    return true;
  }

  // --- REOPEN TICKET ---
  if (id === CUSTOM_IDS.TICKET_REOPEN) {
    if (!staff) {
      await interaction.reply({ content: '❌ Chỉ Staff hoặc Admin mới có quyền mở lại ticket.', flags: MessageFlags.Ephemeral });
      return true;
    }
    if (ticket.status !== TICKET_STATUS.CLOSED) {
      await interaction.reply({ content: 'ℹ️ Ticket này hiện đang mở.', flags: MessageFlags.Ephemeral });
      return true;
    }

    await interaction.deferReply();
    const channel = interaction.channel as TextChannel;
    await channel.permissionOverwrites
      .edit(ticket.creatorId, {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true,
        AttachFiles: true,
      })
      .catch(() => null);

    const nextStatus = ticket.claimedById ? TICKET_STATUS.CLAIMED : TICKET_STATUS.OPEN;
    const reopenedTicket = await ctx.prisma.ticket.update({
      where: { id: ticket.id },
      data: {
        status: nextStatus,
        reopenedById: interaction.user.id,
        reopenedAt: new Date(),
      },
    });

    await refreshTicketControlMessage(interaction.message, settings, catConfig, reopenedTicket);

    await recordStaffActivity(ctx.prisma, {
      guildId: interaction.guildId,
      staffUserId: interaction.user.id,
      actionType: 'TICKET_REOPEN',
      targetId: ticket.creatorId,
      ticketId: ticket.id,
      details: `Mở lại ticket ${ticket.ticketCode}`,
    });

    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      category: 'TICKET_LOG',
      action: 'TICKET_REOPENED',
      actorId: interaction.user.id,
      targetId: ticket.creatorId,
      channelId: ticket.channelId,
      description: `Ticket \`${ticket.ticketCode}\` đã được mở lại bởi <@${interaction.user.id}>.`,
    });

    const reopenedCard = await buildStudioCard({
      settings,
      title: '🔓 TICKET ĐÃ ĐƯỢC MỞ LẠI',
      description: `Ticket \`${ticket.ticketCode}\` đã được mở lại bởi <@${interaction.user.id}>. <@${ticket.creatorId}> có thể tiếp tục trao đổi.`,
      includeLogo: false,
    });
    await interaction.editReply(asEditReplyPayload(reopenedCard));
    return true;
  }

  // --- CLAIM TICKET ---
  if (id === CUSTOM_IDS.TICKET_CLAIM) {
    if (!staff) {
      await interaction.reply({ content: '❌ Chỉ nhân viên hỗ trợ (Staff) mới có thể nhận ticket.', flags: MessageFlags.Ephemeral });
      return true;
    }
    if (ticket.claimedById && ticket.claimedById !== interaction.user.id && !admin) {
      await interaction.reply({
        content: `⚠️ Ticket này đã được nhận bởi <@${ticket.claimedById}>. Chỉ Quản trị viên mới có thể ghi đè (override).`,
        flags: MessageFlags.Ephemeral,
      });
      return true;
    }
    if (ticket.claimedById === interaction.user.id) {
      await interaction.reply({ content: 'ℹ️ Bạn đã là nhân viên phụ trách ticket này rồi.', flags: MessageFlags.Ephemeral });
      return true;
    }

    await interaction.deferReply();
    await ensureUser(ctx.prisma, {
      id: interaction.user.id,
      username: interaction.user.username,
      displayName: interaction.user.displayName,
      avatarUrl: interaction.user.displayAvatarURL(),
    });

    const previousClaimer = ticket.claimedById;
    const claimedTicket = await ctx.prisma.$transaction(async (tx) => {
      const updated = await tx.ticket.update({
        where: { id: ticket.id },
        data: {
          claimedById: interaction.user.id,
          claimedAt: new Date(),
          status: TICKET_STATUS.CLAIMED,
        },
      });
      await tx.ticketMember.create({
        data: {
          ticketId: ticket.id,
          userId: interaction.user.id,
          addedById: interaction.user.id,
          role: 'STAFF',
        },
      });
      return updated;
    });

    await refreshTicketControlMessage(interaction.message, settings, catConfig, claimedTicket);

    await recordStaffActivity(ctx.prisma, {
      guildId: interaction.guildId,
      staffUserId: interaction.user.id,
      actionType: 'TICKET_CLAIM',
      targetId: ticket.creatorId,
      ticketId: ticket.id,
      details: previousClaimer
        ? `Ghi đè nhận ticket ${ticket.ticketCode} (từ ${previousClaimer})`
        : `Nhận xử lý ticket ${ticket.ticketCode}`,
    });

    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      category: 'TICKET_LOG',
      action: previousClaimer ? 'TICKET_CLAIM_OVERRIDE' : 'TICKET_CLAIMED',
      actorId: interaction.user.id,
      targetId: ticket.creatorId,
      channelId: ticket.channelId,
      description: `👨‍💻 Ticket \`${ticket.ticketCode}\` đã được giao cho <@${interaction.user.id}>.${previousClaimer ? ` *(Ghi đè từ <@${previousClaimer}>)*` : ''}`,
    });

    const claimCard = await buildStudioCard({
      settings,
      title: '👨‍💻 TICKET ASSIGNED',
      description: `👨‍💻 Ticket assigned to: <@${interaction.user.id}>${previousClaimer ? `\n*(Administrator override from <@${previousClaimer}>)*` : ''}`,
      includeLogo: false,
    });
    await interaction.editReply(asEditReplyPayload(claimCard));

    // Send private Ephemeral Set-Price button ONLY visible to the claiming Staff inside Purchase tickets!
    if (ticket.categoryKey === 'purchase' && typeof interaction.followUp === 'function') {
      const staffOnlyRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`${CUSTOM_IDS.ORDER_STAFF_CREATE_BTN}:${ticket.id}`)
          .setLabel('💵 Tạo Đơn & Đặt Giá (Staff)')
          .setStyle(ButtonStyle.Success),
      );
      await interaction
        .followUp({
          content: '🔒 **Bảng thao tác riêng của Staff** *(chỉ mình bạn thấy — khách hàng không thấy nút này)*:\nNhấn nút bên dưới hoặc dùng `/order-create` để chốt giá & gửi mã QR tự động cho khách.',
          components: [staffOnlyRow],
          flags: MessageFlags.Ephemeral,
        })
        .catch(() => null);
    }
    return true;
  }

  // --- ADD MEMBER (Discord UserSelectMenu) ---
  if (id === CUSTOM_IDS.TICKET_ADD_MEMBER) {
    if (!staff) {
      await interaction.reply({ content: '❌ Chỉ Staff hoặc Admin mới có quyền thêm thành viên vào ticket.', flags: MessageFlags.Ephemeral });
      return true;
    }
    const userSelect = new UserSelectMenuBuilder()
      .setCustomId(CUSTOM_IDS.TICKET_ADD_MEMBER_SELECT)
      .setPlaceholder('👥 Chọn thành viên cần thêm vào ticket...')
      .setMinValues(1)
      .setMaxValues(1);

    await interaction.reply({
      content: 'Chọn người dùng để cấp quyền xem và nhắn tin trong ticket này:',
      components: [new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(userSelect)],
      flags: MessageFlags.Ephemeral,
    });
    return true;
  }

  // --- REMOVE MEMBER (protects owner & admins) ---
  if (id === CUSTOM_IDS.TICKET_REMOVE_MEMBER) {
    if (!staff) {
      await interaction.reply({ content: '❌ Chỉ Staff hoặc Admin mới có quyền gỡ thành viên khỏi ticket.', flags: MessageFlags.Ephemeral });
      return true;
    }

    const activeAdded = ticket.members.filter(
      (m) => m.role === 'ADDED_MEMBER' && !m.removedAt && m.userId !== ticket.creatorId,
    );

    if (activeAdded.length === 0) {
      await interaction.reply({
        content: 'ℹ️ Hiện không có thành viên bổ sung nào để gỡ khỏi ticket (chủ ticket và quản trị viên luôn được bảo vệ).',
        flags: MessageFlags.Ephemeral,
      });
      return true;
    }

    const uniqueMembers = new Map<string, string>();
    for (const m of activeAdded) {
      uniqueMembers.set(m.userId, m.user?.username || m.userId);
    }

    const menu = new StringSelectMenuBuilder()
      .setCustomId(CUSTOM_IDS.TICKET_REMOVE_MEMBER_SELECT)
      .setPlaceholder('➖ Chọn thành viên cần gỡ khỏi ticket...')
      .addOptions(
        [...uniqueMembers.entries()].slice(0, 25).map(([uid, uname]) => ({
          label: truncate(uname, 100),
          value: uid,
          description: `Discord ID: ${uid}`,
        })),
      );

    await interaction.reply({
      content: 'Chọn thành viên muốn gỡ quyền truy cập khỏi ticket này:',
      components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(menu)],
      flags: MessageFlags.Ephemeral,
    });
    return true;
  }

  // --- GENERATE TRANSCRIPT ---
  if (id === CUSTOM_IDS.TICKET_TRANSCRIPT) {
    await interaction.deferReply();
    const res = await generateAndDispatchTranscript(ctx, ticket, interaction.channel as TextChannel, interaction.user.id);
    const transcriptCard = await buildStudioCard({
      settings,
      title: '📄 TRANSCRIPT GENERATED',
      description: `Đã tạo thành công bản lưu lịch sử hội thoại cho ticket \`${ticket.ticketCode}\` (**${res.messageCount} tin nhắn**) và gửi tới kênh **Ticket Logs**.`,
      includeLogo: false,
      extraFiles: [res.attachment],
    });
    await interaction.editReply(asEditReplyPayload(transcriptCard));
    return true;
  }

  // --- DELETE TICKET ---
  if (id === CUSTOM_IDS.TICKET_DELETE) {
    if (!staff) {
      await interaction.reply({ content: '❌ Chỉ Staff hoặc Admin mới có quyền xóa ticket.', flags: MessageFlags.Ephemeral });
      return true;
    }
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(CUSTOM_IDS.TICKET_DELETE_CONFIRM)
        .setLabel('🗑️ Xác nhận xóa vĩnh viễn')
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId(CUSTOM_IDS.TICKET_DELETE_CANCEL)
        .setLabel('Hủy')
        .setStyle(ButtonStyle.Secondary),
    );
    await interaction.reply({
      content: `⚠️ Bạn có chắc chắn muốn xóa kênh ticket \`${ticket.ticketCode}\`? Hệ thống sẽ tự động lưu Transcript trước khi xóa kênh.`,
      components: [row],
      flags: MessageFlags.Ephemeral,
    });
    return true;
  }

  if (id === CUSTOM_IDS.TICKET_DELETE_CANCEL) {
    await interaction.update({ content: '✅ Đã hủy thao tác xóa ticket.', components: [] });
    return true;
  }

  if (id === CUSTOM_IDS.TICKET_DELETE_CONFIRM) {
    if (!staff) {
      await interaction.reply({ content: '❌ Không có quyền xóa ticket.', flags: MessageFlags.Ephemeral });
      return true;
    }
    await interaction.update({ content: '⏳ Đang xuất transcript cuối cùng và xóa kênh ticket trong 3 giây...', components: [] });
    const channel = interaction.channel as TextChannel;
    const deletedAt = new Date();
    const channelNameSnapshot = channel.name || ticket.ticketCode.toLowerCase();

    const updatedTicket = await ctx.prisma.ticket.update({
      where: { id: ticket.id },
      data: {
        status: TICKET_STATUS.DELETED,
        closedAt: ticket.closedAt ?? deletedAt,
        closedById: ticket.closedById ?? interaction.user.id,
      },
    });

    let transcriptResult: { attachment: AttachmentBuilder; messageCount: number; fileName: string } | null = null;
    try {
      transcriptResult = await exportTicketTranscriptFile(ctx.prisma, updatedTicket, channel);
    } catch (err) {
      logger.warn('Transcript export before delete encountered error', err);
    }

    const totalDurationSecs = Math.max(1, Math.floor((deletedAt.getTime() - ticket.createdAt.getTime()) / 1000));

    await dispatchSystemLog(ctx.prisma, ctx.client, {
      guildId: interaction.guildId,
      category: 'TICKET_LOG',
      action: 'TICKET_DELETED',
      accentColor: 0xef4444,
      title: `🗑️ LOG XÓA TICKET – ${ticket.ticketCode}`,
      actorId: interaction.user.id,
      targetId: ticket.creatorId,
      channelId: null,
      result: 'WARNING',
      description: `Kênh ticket **#${channelNameSnapshot}** (\`${ticket.ticketCode}\`) đã bị xóa vĩnh viễn bởi <@${interaction.user.id}>.${transcriptResult ? '\n📄 *Đã đính kèm file Transcript HTML lưu trữ lịch sử chat bên dưới.*' : ''}`,
      fields: [
        { name: '🎫 Mã Ticket', value: `\`${ticket.ticketCode}\``, inline: true },
        { name: '💬 Tên kênh đã xóa', value: `\`#${channelNameSnapshot}\` (\`${ticket.channelId}\`)`, inline: true },
        { name: '📁 Danh mục', value: catConfig ? `${catConfig.emoji} ${catConfig.label}` : ticket.categoryKey, inline: true },
        { name: '👤 Người mở Ticket', value: `<@${ticket.creatorId}>`, inline: true },
        { name: '👨‍💻 Staff phụ trách', value: ticket.claimedById ? `<@${ticket.claimedById}>` : 'Chưa gán', inline: true },
        { name: '🗑️ Người xóa', value: `<@${interaction.user.id}>`, inline: true },
        { name: '📝 Lý do đóng', value: updatedTicket.closeReason || 'Xóa trực tiếp bởi Staff', inline: false },
        { name: '💬 Tổng số tin nhắn', value: transcriptResult ? `${transcriptResult.messageCount} tin nhắn` : 'Không xác định', inline: true },
        { name: '📅 Thời gian mở', value: formatDateTimeVN(ticket.createdAt), inline: true },
        { name: '⏱️ Tổng thời gian tồn tại', value: formatDurationVN(totalDurationSecs), inline: true },
      ],
      files: transcriptResult ? [transcriptResult.attachment] : undefined,
      details: {
        ticketCode: ticket.ticketCode,
        channelName: channelNameSnapshot,
        categoryKey: ticket.categoryKey,
        closeReason: updatedTicket.closeReason,
        messageCount: transcriptResult?.messageCount ?? null,
      },
    });

    setTimeout(() => {
      channel.delete(`Ticket ${ticket.ticketCode} deleted by ${interaction.user.tag}`).catch(() => null);
    }, 3000);
    return true;
  }

  return false;
}

export async function handleTicketUserSelect(
  interaction: UserSelectMenuInteraction,
  ctx: BotContext,
): Promise<boolean> {
  if (interaction.customId !== CUSTOM_IDS.TICKET_ADD_MEMBER_SELECT) return false;
  if (!interaction.guild || !interaction.guildId) return true;

  const ticket = await ctx.prisma.ticket.findUnique({ where: { channelId: interaction.channelId } });
  if (!ticket) {
    await interaction.reply({ content: '❌ Không tìm thấy ticket.', flags: MessageFlags.Ephemeral });
    return true;
  }

  const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
  const catConfig = await ctx.prisma.ticketCategoryConfig.findUnique({
    where: { guildId_key: { guildId: interaction.guildId, key: ticket.categoryKey } },
  });
  if (!isStaffMember(interaction.member as GuildMember | null, settings, catConfig?.staffRoleId)) {
    await interaction.reply({ content: '❌ Bạn không có quyền thêm thành viên.', flags: MessageFlags.Ephemeral });
    return true;
  }

  const targetUser = interaction.users.first();
  if (!targetUser) return true;

  const channel = interaction.channel as TextChannel;
  await channel.permissionOverwrites.edit(targetUser.id, {
    ViewChannel: true,
    SendMessages: true,
    ReadMessageHistory: true,
    AttachFiles: true,
  });

  await ctx.prisma.$transaction(async (tx) => {
    await ensureUser(tx, {
      id: targetUser.id,
      username: targetUser.username,
      displayName: targetUser.displayName,
      avatarUrl: targetUser.displayAvatarURL(),
    });
    await tx.ticketMember.create({
      data: {
        ticketId: ticket.id,
        userId: targetUser.id,
        addedById: interaction.user.id,
        role: 'ADDED_MEMBER',
      },
    });
  });

  await dispatchSystemLog(ctx.prisma, ctx.client, {
    guildId: interaction.guildId,
    category: 'TICKET_LOG',
    action: 'TICKET_MEMBER_ADDED',
    actorId: interaction.user.id,
    targetId: targetUser.id,
    channelId: ticket.channelId,
    description: `<@${interaction.user.id}> đã thêm <@${targetUser.id}> vào ticket \`${ticket.ticketCode}\`.`,
  });

  await interaction.update({
    content: `✅ Đã thêm <@${targetUser.id}> vào ticket \`${ticket.ticketCode}\`!`,
    components: [],
  });
  await channel.send(`👥 <@${targetUser.id}> đã được thêm vào ticket bởi <@${interaction.user.id}>.`);
  return true;
}

export async function handleTicketRemoveMemberSelect(
  interaction: StringSelectMenuInteraction,
  ctx: BotContext,
): Promise<boolean> {
  if (interaction.customId !== CUSTOM_IDS.TICKET_REMOVE_MEMBER_SELECT) return false;
  if (!interaction.guild || !interaction.guildId) return true;

  const ticket = await ctx.prisma.ticket.findUnique({ where: { channelId: interaction.channelId } });
  if (!ticket) return true;

  const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
  const catConfig = await ctx.prisma.ticketCategoryConfig.findUnique({
    where: { guildId_key: { guildId: interaction.guildId, key: ticket.categoryKey } },
  });
  if (!isStaffMember(interaction.member as GuildMember | null, settings, catConfig?.staffRoleId)) {
    await interaction.reply({ content: '❌ Không có quyền gỡ thành viên.', flags: MessageFlags.Ephemeral });
    return true;
  }

  const targetUserId = interaction.values[0];
  if (targetUserId === ticket.creatorId) {
    await interaction.update({ content: '❌ Không thể gỡ chủ sở hữu ticket!', components: [] });
    return true;
  }

  const targetMember = await interaction.guild.members.fetch(targetUserId).catch(() => null);
  if (targetMember && isAdminMember(targetMember, settings)) {
    await interaction.update({ content: '❌ Không thể gỡ Quản trị viên khỏi ticket!', components: [] });
    return true;
  }

  const channel = interaction.channel as TextChannel;
  await channel.permissionOverwrites.delete(targetUserId).catch(() => null);

  await ctx.prisma.ticketMember.updateMany({
    where: { ticketId: ticket.id, userId: targetUserId, removedAt: null },
    data: { removedAt: new Date(), removedById: interaction.user.id },
  });

  await dispatchSystemLog(ctx.prisma, ctx.client, {
    guildId: interaction.guildId,
    category: 'TICKET_LOG',
    action: 'TICKET_MEMBER_REMOVED',
    actorId: interaction.user.id,
    targetId: targetUserId,
    channelId: ticket.channelId,
    description: `<@${interaction.user.id}> đã gỡ <@${targetUserId}> khỏi ticket \`${ticket.ticketCode}\`.`,
  });

  await interaction.update({ content: `✅ Đã gỡ <@${targetUserId}> khỏi ticket \`${ticket.ticketCode}\`.`, components: [] });
  await channel.send(`➖ <@${targetUserId}> đã được gỡ khỏi ticket bởi <@${interaction.user.id}>.`);
  return true;
}

export async function handleTicketCloseModal(
  interaction: ModalSubmitInteraction,
  ctx: BotContext,
): Promise<boolean> {
  if (interaction.customId !== CUSTOM_IDS.TICKET_CLOSE_MODAL) return false;
  if (!interaction.guild || !interaction.guildId || !interaction.channelId) return true;

  const ticket = await ctx.prisma.ticket.findUnique({ where: { channelId: interaction.channelId } });
  if (!ticket) {
    await interaction.reply({ content: '❌ Không tìm thấy thông tin ticket.', flags: MessageFlags.Ephemeral });
    return true;
  }

  const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
  const catConfig = await ctx.prisma.ticketCategoryConfig.findUnique({
    where: { guildId_key: { guildId: interaction.guildId, key: ticket.categoryKey } },
  });
  const member =
    (interaction.member as GuildMember | null) ||
    (await interaction.guild.members.fetch(interaction.user.id).catch(() => null));
  if (!isStaffMember(member, settings, catConfig?.staffRoleId)) {
    await interaction.reply({
      content: '❌ Chỉ role được setup (Staff / Admin) mới có quyền đóng ticket này.',
      flags: MessageFlags.Ephemeral,
    });
    return true;
  }

  const reason = interaction.fields.getTextInputValue('close_reason').trim();
  const now = new Date();
  const handlingSeconds = Math.max(1, Math.floor((now.getTime() - (ticket.claimedAt || ticket.createdAt).getTime()) / 1000));

  await interaction.deferReply();

  const channel = interaction.channel as TextChannel;
  // Lock ticket creator from sending messages while keeping ticket intact for reopen/transcript
  await channel.permissionOverwrites
    .edit(ticket.creatorId, {
      ViewChannel: true,
      SendMessages: false,
      ReadMessageHistory: true,
    })
    .catch(() => null);

  const closedTicket = await ctx.prisma.ticket.update({
    where: { id: ticket.id },
    data: {
      status: TICKET_STATUS.CLOSED,
      closeReason: reason,
      closedById: interaction.user.id,
      closedAt: now,
    },
  });

  // Update original control panel message (supports both Components V2 & legacy ActionRows)
  const recentMsgs = await channel.messages.fetch({ limit: 50 }).catch(() => null);
  const controlMsg = recentMsgs?.find(
    (m) => m.author.id === ctx.client.user?.id && messageHasCustomId(m, CUSTOM_IDS.TICKET_CLOSE),
  );
  if (controlMsg) {
    await refreshTicketControlMessage(controlMsg, settings, catConfig, closedTicket);
  }

  // Record staff completion stats if staff/claimer closed it
  const staffId = ticket.claimedById || interaction.user.id;
  await ensureUser(ctx.prisma, {
    id: interaction.user.id,
    username: interaction.user.username,
    displayName: interaction.user.displayName,
  });
  await recordStaffActivity(ctx.prisma, {
    guildId: interaction.guildId,
    staffUserId: staffId,
    actionType: 'TICKET_CLOSE',
    targetId: ticket.creatorId,
    ticketId: ticket.id,
    durationSeconds: handlingSeconds,
    details: `Đóng ticket ${ticket.ticketCode} – Lý do: ${reason}`,
  });

  const closeCard = await buildStudioCard({
    settings,
    topText: `<@${ticket.creatorId}>`,
    title: `🔒 TICKET ĐÃ ĐÓNG – ${ticket.ticketCode}`,
    description: `Ticket đã được đóng bởi <@${interaction.user.id}>.\n\n*Staff có thể bấm **🔓 Reopen Ticket**, **📄 Generate Transcript** hoặc **🗑️ Delete Ticket** ở bảng điều khiển phía trên.*`,
    fields: [
      { label: '📝 **Lý do đóng**', value: reason },
      { label: '🕒 **Thời gian đóng**', value: formatDateTimeVN(now) },
    ],
    includeLogo: false,
  });

  await interaction.editReply(asEditReplyPayload(closeCard));

  // Notify customer via DM safely
  const creatorUser = await ctx.client.users.fetch(ticket.creatorId).catch(() => null);
  if (creatorUser) {
    const dmCard = await buildStudioCard({
      settings,
      title: `🔒 Ticket ${ticket.ticketCode} đã được đóng`,
      description: `Xin chào **${creatorUser.username}**, ticket hỗ trợ **${ticket.ticketCode}** của bạn tại **${settings.storeName}** đã được đóng.`,
      fields: [
        { label: '📝 **Lý do**', value: reason },
        { label: '🕒 **Thời gian**', value: formatDateTimeVN(now) },
      ],
    });
    await creatorUser.send(asMessagePayload(dmCard)).catch(() => null);
  }

  let closeTranscript: { attachment: AttachmentBuilder; messageCount: number; fileName: string } | null = null;
  try {
    closeTranscript = await exportTicketTranscriptFile(ctx.prisma, closedTicket, channel);
  } catch (err) {
    logger.warn('Transcript export on close encountered error', err);
  }

  await dispatchSystemLog(ctx.prisma, ctx.client, {
    guildId: interaction.guildId,
    category: 'TICKET_LOG',
    action: 'TICKET_CLOSED',
    accentColor: 0xf59e0b,
    title: `🔒 LOG ĐÓNG TICKET – ${ticket.ticketCode}`,
    actorId: interaction.user.id,
    targetId: ticket.creatorId,
    channelId: ticket.channelId,
    description: `Ticket \`${ticket.ticketCode}\` (**#${channel.name}**) đã được đóng bởi <@${interaction.user.id}>.${closeTranscript ? '\n📄 *Đã tự động đính kèm file Transcript HTML lưu trữ bên dưới.*' : ''}`,
    fields: [
      { name: '🎫 Mã Ticket', value: `\`${ticket.ticketCode}\``, inline: true },
      { name: '📁 Danh mục', value: catConfig ? `${catConfig.emoji} ${catConfig.label}` : ticket.categoryKey, inline: true },
      { name: '👤 Người mở Ticket', value: `<@${ticket.creatorId}>`, inline: true },
      { name: '👨‍💻 Staff phụ trách', value: ticket.claimedById ? `<@${ticket.claimedById}>` : 'Chưa gán', inline: true },
      { name: '🔒 Người đóng', value: `<@${interaction.user.id}>`, inline: true },
      { name: '📝 Lý do đóng', value: reason, inline: false },
      { name: '💬 Tổng số tin nhắn', value: closeTranscript ? `${closeTranscript.messageCount} tin nhắn` : 'Không xác định', inline: true },
      { name: '📅 Thời gian mở', value: formatDateTimeVN(ticket.createdAt), inline: true },
      { name: '⏱️ Thời gian xử lý', value: formatDurationVN(handlingSeconds), inline: true },
    ],
    files: closeTranscript ? [closeTranscript.attachment] : undefined,
    details: {
      ticketCode: ticket.ticketCode,
      channelName: channel.name,
      closeReason: reason,
      handlingSeconds,
      messageCount: closeTranscript?.messageCount ?? null,
    },
  });

  return true;
}

export async function exportTicketTranscriptFile(
  prisma: PrismaClient,
  ticket: Ticket,
  channel: TextChannel,
) {
  const fullTicket = await prisma.ticket.findUniqueOrThrow({
    where: { id: ticket.id },
    include: { creator: true, claimer: true, members: { include: { user: true } } },
  });
  const catConfig = await prisma.ticketCategoryConfig.findUnique({
    where: { guildId_key: { guildId: ticket.guildId, key: ticket.categoryKey } },
  });
  const messages = await fetchAllChannelMessages(channel);
  const saved = saveTranscriptFile({
    ticket: fullTicket,
    categoryLabel: catConfig ? `${catConfig.emoji} ${catConfig.label}` : ticket.categoryKey,
    messages,
    format: 'html',
  });

  await prisma.ticket.update({
    where: { id: ticket.id },
    data: { transcriptPath: saved.filePath },
  });

  return { ...saved, messageCount: messages.length, catConfig, fullTicket };
}

async function generateAndDispatchTranscript(
  ctx: BotContext,
  ticket: Ticket,
  channel: TextChannel,
  actorId: string,
) {
  const exported = await exportTicketTranscriptFile(ctx.prisma, ticket, channel);

  await dispatchSystemLog(ctx.prisma, ctx.client, {
    guildId: ticket.guildId,
    category: 'TICKET_LOG',
    action: 'TRANSCRIPT_GENERATED',
    accentColor: 0x6366f1,
    title: `📄 TRANSCRIPT TICKET – ${ticket.ticketCode}`,
    actorId,
    targetId: ticket.creatorId,
    channelId: ticket.channelId,
    description: `Bản ghi lịch sử (Transcript) cho ticket \`${ticket.ticketCode}\` (${exported.messageCount} tin nhắn).`,
    fields: [
      { name: '📁 Danh mục', value: exported.catConfig?.label || ticket.categoryKey, inline: true },
      { name: '👤 Người tạo', value: `<@${ticket.creatorId}>`, inline: true },
      { name: '👨‍💻 Staff phụ trách', value: ticket.claimedById ? `<@${ticket.claimedById}>` : 'Chưa gán', inline: true },
      { name: '📝 Lý do đóng', value: exported.fullTicket.closeReason || 'Đang mở', inline: false },
    ],
    files: [exported.attachment],
  });

  return {
    filePath: exported.filePath,
    fileName: exported.fileName,
    attachment: exported.attachment,
    messageCount: exported.messageCount,
  };
}
