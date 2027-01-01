import { GuildMember, MessageFlags, SlashCommandBuilder } from 'discord.js';
import { SlashCommand } from '../../types/discord';
import { getOrCreateSettings } from '../../services/settingsService';
import { isAdminMember } from '../../utils/permissions';
import { createBrandEmbed } from '../../utils/brand';
import { slugify } from '../../utils/format';
import { getRecruitmentPositions } from './recruitmentService';

export const recruitmentPositionCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('recruitment-position')
    .setDescription('Quản lý các vị trí tuyển dụng & role tự động gán (Admin)')
    .addSubcommand((s) => s.setName('list').setDescription('Xem danh sách vị trí tuyển dụng'))
    .addSubcommand((s) =>
      s
        .setName('add')
        .setDescription('Thêm hoặc cập nhật vị trí tuyển dụng')
        .addStringOption((o) => o.setName('name').setDescription('Tên vị trí (vd: Support Staff, Designer)').setRequired(true))
        .addStringOption((o) => o.setName('description').setDescription('Mô tả công việc').setRequired(false))
        .addRoleOption((o) => o.setName('role').setDescription('Role tự động gán khi được duyệt').setRequired(false)),
    )
    .addSubcommand((s) =>
      s
        .setName('toggle')
        .setDescription('Bật / tắt vị trí tuyển dụng')
        .addStringOption((o) => o.setName('key').setDescription('Key vị trí (vd: support-staff)').setRequired(true))
        .addBooleanOption((o) => o.setName('enabled').setDescription('Bật/tắt').setRequired(true)),
    ),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const sub = interaction.options.getSubcommand();

    if (sub === 'list') {
      const positions = await getRecruitmentPositions(ctx.prisma, interaction.guildId, false);
      const lines = positions.map(
        (p) =>
          `${p.enabled ? '🟢' : '🔴'} **${p.name}** (\`${p.key}\`) — Role: ${p.roleId ? `<@&${p.roleId}>` : '*Mặc định*'}\n└ ${p.description || 'Không có mô tả'}`,
      );
      await interaction.reply({
        embeds: [
          createBrandEmbed(settings, {
            title: '👥 DANH SÁCH VỊ TRÍ TUYỂN DỤNG',
            description: lines.join('\n\n') || '*Chưa có vị trí.*',
          }),
        ],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (!isAdminMember(interaction.member as GuildMember | null, settings)) {
      await interaction.reply({ content: '❌ Chỉ Quản trị viên mới có quyền cấu hình tuyển dụng.', flags: MessageFlags.Ephemeral });
      return;
    }

    if (sub === 'add') {
      const name = interaction.options.getString('name', true).trim();
      const key = slugify(name);
      const description = interaction.options.getString('description') || null;
      const role = interaction.options.getRole('role');

      const saved = await ctx.prisma.recruitmentPosition.upsert({
        where: { guildId_key: { guildId: interaction.guildId, key } },
        update: { name, description, ...(role ? { roleId: role.id } : {}), enabled: true },
        create: { guildId: interaction.guildId, key, name, description, roleId: role?.id || null, enabled: true },
      });

      await interaction.reply({
        content: `✅ Đã lưu vị trí tuyển dụng **${saved.name}** (\`${saved.key}\`)${saved.roleId ? ` với Role <@&${saved.roleId}>` : ''}.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (sub === 'toggle') {
      const key = interaction.options.getString('key', true).trim().toLowerCase();
      const enabled = interaction.options.getBoolean('enabled', true);
      const existing = await ctx.prisma.recruitmentPosition.findUnique({
        where: { guildId_key: { guildId: interaction.guildId, key } },
      });
      if (!existing) {
        await interaction.reply({ content: `❌ Không tìm thấy vị trí \`${key}\`.`, flags: MessageFlags.Ephemeral });
        return;
      }
      await ctx.prisma.recruitmentPosition.update({ where: { id: existing.id }, data: { enabled } });
      await interaction.reply({
        content: `✅ Vị trí **${existing.name}** hiện đang **${enabled ? 'MỞ' : 'ĐÓNG'}**.`,
        flags: MessageFlags.Ephemeral,
      });
    }
  },
};

export const recruitmentCommands: SlashCommand[] = [recruitmentPositionCommand];
