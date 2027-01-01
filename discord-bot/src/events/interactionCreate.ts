import { Collection, Interaction, MessageFlags } from 'discord.js';
import { BotContext, SlashCommand } from '../types/discord';
import { globalRateLimiter } from '../utils/rateLimit';
import { logger } from '../utils/logger';
import {
  handleTicketButtonInteraction,
  handleTicketCloseModal,
  handleTicketCreateSelect,
  handleTicketRemoveMemberSelect,
  handleTicketUserSelect,
} from '../modules/ticket/ticketService';
import { handleOrderButtonInteraction, handleOrderModalSubmit, handleOrderSelectInteraction } from '../modules/orders/orderService';
import { handleFeedbackButtonInteraction, handleFeedbackModalSubmit } from '../modules/feedback/feedbackService';
import {
  handleRecruitmentButton,
  handleRecruitmentModal,
  handleRecruitmentSelect,
} from '../modules/recruitment/recruitmentService';
import { handleRoleButtonInteraction, handleRoleSelectInteraction } from '../modules/autorole/autoRoleService';
import { handleFiveMButton, handleFiveMModal, handleFiveMSelect } from '../modules/fivem/fivemService';
import { handleAntiRaidButton } from '../modules/antiraid/antiRaidService';

export async function handleInteractionCreate(
  interaction: Interaction,
  slashCommands: Collection<string, SlashCommand>,
  ctx: BotContext,
): Promise<void> {
  try {
    // 1. Slash Commands
    if (interaction.isChatInputCommand()) {
      const cmd = slashCommands.get(interaction.commandName);
      if (!cmd) {
        await interaction.reply({ content: '❌ Lệnh không tồn tại hoặc chưa được cập nhật.', flags: MessageFlags.Ephemeral });
        return;
      }

      const rate = globalRateLimiter.consume(`slash:${interaction.commandName}:${interaction.user.id}`, 6, 10_000);
      if (!rate.allowed) {
        await interaction.reply({
          content: `⏳ Bạn thao tác quá nhanh, vui lòng chờ ${Math.ceil(rate.retryAfterMs / 1000)} giây.`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      await cmd.execute(interaction, ctx);
      return;
    }

    // 2. Buttons
    if (interaction.isButton()) {
      const rate = globalRateLimiter.consume(`btn:${interaction.user.id}`, 8, 10_000);
      if (!rate.allowed) {
        await interaction.reply({
          content: `⏳ Vui lòng chờ ${Math.ceil(rate.retryAfterMs / 1000)} giây trước khi bấm tiếp.`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      if (await handleTicketButtonInteraction(interaction, ctx)) return;
      if (await handleOrderButtonInteraction(interaction, ctx)) return;
      if (await handleFeedbackButtonInteraction(interaction, ctx)) return;
      if (await handleRecruitmentButton(interaction, ctx)) return;
      if (await handleRoleButtonInteraction(interaction, ctx)) return;
      if (await handleFiveMButton(interaction, ctx)) return;
      if (await handleAntiRaidButton(interaction, ctx)) return;
      return;
    }

    // 3. String Select Menus
    if (interaction.isStringSelectMenu()) {
      if (await handleTicketCreateSelect(interaction, ctx)) return;
      if (await handleTicketRemoveMemberSelect(interaction, ctx)) return;
      if (await handleOrderSelectInteraction(interaction, ctx)) return;
      if (await handleRecruitmentSelect(interaction, ctx)) return;
      if (await handleRoleSelectInteraction(interaction, ctx)) return;
      if (await handleFiveMSelect(interaction, ctx)) return;
      return;
    }

    // 4. User Select Menus
    if (interaction.isUserSelectMenu()) {
      if (await handleTicketUserSelect(interaction, ctx)) return;
      return;
    }

    // 5. Modals
    if (interaction.isModalSubmit()) {
      if (await handleTicketCloseModal(interaction, ctx)) return;
      if (await handleOrderModalSubmit(interaction, ctx)) return;
      if (await handleFeedbackModalSubmit(interaction, ctx)) return;
      if (await handleRecruitmentModal(interaction, ctx)) return;
      if (await handleFiveMModal(interaction, ctx)) return;
      return;
    }
  } catch (err) {
    logger.error('Interaction handling failed', {
      type: interaction.type,
      userId: interaction.user?.id,
      error: err instanceof Error ? err.message : String(err),
    });

    if (interaction.isRepliable()) {
      const msg = '❌ Đã xảy ra lỗi trong quá trình xử lý tương tác. Hệ thống đã ghi nhận lỗi để quản trị viên kiểm tra.';
      if (interaction.deferred || interaction.replied) {
        await interaction.followUp({ content: msg, flags: MessageFlags.Ephemeral }).catch(() => null);
      } else {
        await interaction.reply({ content: msg, flags: MessageFlags.Ephemeral }).catch(() => null);
      }
    }
  }
}
