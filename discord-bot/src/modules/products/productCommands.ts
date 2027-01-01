import { ChatInputCommandInteraction, GuildMember, MessageFlags, SlashCommandBuilder } from 'discord.js';
import { BotContext, SlashCommand } from '../../types/discord';
import { DEFAULT_PRODUCT_CATEGORIES, LICENSE_TYPES, LicenseType } from '../../config/constants';
import { getOrCreateSettings } from '../../services/settingsService';
import { isAdminMember } from '../../utils/permissions';
import { asEditReplyPayload, asReplyPayload, buildStudioCard } from '../../utils/componentsV2';
import { formatVND, isValidHttpUrl, truncate } from '../../utils/format';
import { formatDateTimeVN } from '../../utils/time';
import { dispatchSystemLog } from '../logging/loggingService';
import {
  createProduct,
  createProductCategory,
  editProduct,
  findProductByIdentifier,
  formatStockLabel,
  listProductCategories,
  listProducts,
  removeOrDisableProduct,
  toggleProductCategory,
  updateProductStock,
} from './productService';
import { formatProductPrice } from './storefrontService';

const categoryChoices = DEFAULT_PRODUCT_CATEGORIES.map((c) => ({ name: c.name, value: c.slug }));
const licenseChoices = LICENSE_TYPES.map((l) => ({ name: l, value: l }));

async function requireAdmin(interaction: ChatInputCommandInteraction, ctx: BotContext): Promise<boolean> {
  if (!interaction.guildId) {
    await interaction.reply({ content: '❌ Lệnh này chỉ sử dụng trong máy chủ.', flags: MessageFlags.Ephemeral });
    return false;
  }
  const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
  const member = interaction.member as GuildMember | null;
  if (!isAdminMember(member, settings)) {
    await interaction.reply({
      content: '❌ Bạn không có quyền Quản trị viên (Administrator) để thực hiện lệnh này.',
      flags: MessageFlags.Ephemeral,
    });
    return false;
  }
  return true;
}

export const productAddCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('product-add')
    .setDescription('Thêm sản phẩm mới vào AngelOfBKM Store (Admin)')
    .addStringOption((o) => o.setName('name').setDescription('Tên sản phẩm').setRequired(true).setMaxLength(100))
    .addIntegerOption((o) => o.setName('price').setDescription('Giá sản phẩm (VNĐ — nhập 0 nếu để Liên hệ Discord)').setRequired(true).setMinValue(0).setMaxValue(1000000000))
    .addStringOption((o) =>
      o
        .setName('category')
        .setDescription('Mặt hàng Gian Hàng (vd: launcher, script-other, maps-other, ...)')
        .setRequired(true)
        .addChoices(...categoryChoices),
    )
    .addStringOption((o) => o.setName('description').setDescription('Mô tả sản phẩm').setRequired(true).setMaxLength(1000))
    .addStringOption((o) => o.setName('license').setDescription('Loại license').setRequired(true).addChoices(...licenseChoices))
    .addIntegerOption((o) => o.setName('stock').setDescription('Tồn kho (-1 = không giới hạn)').setRequired(false).setMinValue(-1))
    .addStringOption((o) => o.setName('delivery').setDescription('Phương thức bàn giao (vd: Digital Key / Manual Delivery)').setRequired(false))
    .addStringOption((o) => o.setName('image').setDescription('URL hình ảnh sản phẩm').setRequired(false))
    .addBooleanOption((o) => o.setName('available').setDescription('Đang mở bán? (mặc định: true)').setRequired(false)),
  async execute(interaction, ctx) {
    if (!(await requireAdmin(interaction, ctx))) return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const image = interaction.options.getString('image');
    if (image && !isValidHttpUrl(image)) {
      await interaction.editReply('❌ URL hình ảnh không hợp lệ (phải bắt đầu bằng http:// hoặc https://).');
      return;
    }

    try {
      const product = await createProduct(ctx.prisma, {
        name: interaction.options.getString('name', true),
        price: interaction.options.getInteger('price', true),
        categorySlug: interaction.options.getString('category', true),
        description: interaction.options.getString('description', true),
        licenseType: interaction.options.getString('license', true) as LicenseType,
        stockQuantity: interaction.options.getInteger('stock') ?? -1,
        deliveryMethod: interaction.options.getString('delivery') || 'Manual Staff Delivery',
        imageUrl: image,
        isAvailable: interaction.options.getBoolean('available') ?? true,
      });

      const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId!);
      const card = await buildStudioCard({
        settings,
        title: `✅ ĐÃ THÊM SẢN PHẨM MỚI – ${product.productCode}`,
        description: `**${product.name}**\n${product.description}`,
        fields: [
          { label: '🆔 **Mã SP**', value: `\`${product.productCode}\`` },
          { label: '📁 **Danh mục**', value: product.category.name },
          { label: '💰 **Giá bán**', value: `**${formatProductPrice(product.price)}**` },
          { label: '🔑 **License**', value: product.licenseType },
          { label: '📦 **Tồn kho**', value: formatStockLabel(product.stockQuantity) },
          { label: '🚚 **Bàn giao**', value: product.deliveryMethod },
        ],
        customImageUrl: product.imageUrl,
      });

      await dispatchSystemLog(ctx.prisma, ctx.client, {
        guildId: interaction.guildId!,
        category: 'ADMIN_ACTION_LOG',
        action: 'PRODUCT_ADD',
        actorId: interaction.user.id,
        channelId: interaction.channelId,
        description: `Đã thêm sản phẩm **${product.name}** (\`${product.productCode}\`) – ${formatProductPrice(product.price)}.`,
      });

      await interaction.editReply(asEditReplyPayload(card));
    } catch (err) {
      await interaction.editReply(`❌ Không thể thêm sản phẩm: ${err instanceof Error ? err.message : String(err)}`);
    }
  },
};

export const productEditCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('product-edit')
    .setDescription('Chỉnh sửa thông tin sản phẩm (Admin)')
    .addStringOption((o) => o.setName('product').setDescription('Mã sản phẩm (vd: PROD-0001) hoặc ID').setRequired(true))
    .addStringOption((o) => o.setName('name').setDescription('Tên mới').setRequired(false))
    .addIntegerOption((o) => o.setName('price').setDescription('Giá mới (VNĐ — nhập 0 nếu để Liên hệ Discord)').setRequired(false).setMinValue(0).setMaxValue(1000000000))
    .addStringOption((o) => o.setName('category').setDescription('Danh mục mới (slug hoặc tên)').setRequired(false))
    .addStringOption((o) => o.setName('description').setDescription('Mô tả mới').setRequired(false))
    .addStringOption((o) => o.setName('license').setDescription('Loại license mới').setRequired(false).addChoices(...licenseChoices))
    .addStringOption((o) => o.setName('delivery').setDescription('Phương thức bàn giao mới').setRequired(false))
    .addStringOption((o) => o.setName('image').setDescription('URL hình ảnh mới').setRequired(false))
    .addBooleanOption((o) => o.setName('available').setDescription('Trạng thái mở bán').setRequired(false)),
  async execute(interaction, ctx) {
    if (!(await requireAdmin(interaction, ctx))) return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const image = interaction.options.getString('image');
    if (image && !isValidHttpUrl(image)) {
      await interaction.editReply('❌ URL hình ảnh không hợp lệ.');
      return;
    }

    try {
      const updated = await editProduct(ctx.prisma, interaction.options.getString('product', true), {
        name: interaction.options.getString('name') ?? undefined,
        price: interaction.options.getInteger('price') ?? undefined,
        categorySlug: interaction.options.getString('category') ?? undefined,
        description: interaction.options.getString('description') ?? undefined,
        licenseType: (interaction.options.getString('license') as LicenseType | null) ?? undefined,
        deliveryMethod: interaction.options.getString('delivery') ?? undefined,
        imageUrl: image ?? undefined,
        isAvailable: interaction.options.getBoolean('available') ?? undefined,
      });

      const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId!);
      const card = await buildStudioCard({
        settings,
        title: `✏️ ĐÃ CẬP NHẬT SẢN PHẨM – ${updated.productCode}`,
        description: `**${updated.name}**\n${updated.description}`,
        fields: [
          { label: '💰 **Giá bán**', value: `**${formatProductPrice(updated.price)}**` },
          { label: '📁 **Danh mục**', value: updated.category.name },
          { label: '🔑 **License**', value: updated.licenseType },
          { label: '📦 **Tồn kho**', value: formatStockLabel(updated.stockQuantity) },
          { label: '🟢 **Mở bán**', value: updated.isAvailable ? 'Có' : 'Tạm ẩn' },
        ],
      });

      await dispatchSystemLog(ctx.prisma, ctx.client, {
        guildId: interaction.guildId!,
        category: 'ADMIN_ACTION_LOG',
        action: 'PRODUCT_EDIT',
        actorId: interaction.user.id,
        channelId: interaction.channelId,
        description: `Đã cập nhật sản phẩm \`${updated.productCode}\` (${updated.name}).`,
      });

      await interaction.editReply(asEditReplyPayload(card));
    } catch (err) {
      await interaction.editReply(`❌ ${err instanceof Error ? err.message : String(err)}`);
    }
  },
};

export const productRemoveCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('product-remove')
    .setDescription('Tạm ngưng bán hoặc xóa sản phẩm (Admin)')
    .addStringOption((o) => o.setName('product').setDescription('Mã sản phẩm (vd: PROD-0001)').setRequired(true))
    .addBooleanOption((o) => o.setName('permanent').setDescription('Xóa vĩnh viễn nếu chưa có đơn hàng?').setRequired(false)),
  async execute(interaction, ctx) {
    if (!(await requireAdmin(interaction, ctx))) return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    try {
      const permanent = interaction.options.getBoolean('permanent') ?? false;
      const res = await removeOrDisableProduct(ctx.prisma, interaction.options.getString('product', true), permanent);

      await dispatchSystemLog(ctx.prisma, ctx.client, {
        guildId: interaction.guildId!,
        category: 'ADMIN_ACTION_LOG',
        action: res.deleted ? 'PRODUCT_DELETE' : 'PRODUCT_DISABLE',
        actorId: interaction.user.id,
        channelId: interaction.channelId,
        description: `${res.deleted ? 'Đã xóa vĩnh viễn' : 'Đã vô hiệu hóa'} sản phẩm \`${res.product.productCode}\` (${res.product.name}).`,
      });

      await interaction.editReply(
        res.deleted
          ? `🗑️ Đã xóa vĩnh viễn sản phẩm **${res.product.name}** (\`${res.product.productCode}\`).`
          : `⏸️ Đã tạm ngưng bán sản phẩm **${res.product.name}** (\`${res.product.productCode}\`).${permanent ? ' *(Giữ lại lịch sử vì sản phẩm đã có đơn hàng)*' : ''}`,
      );
    } catch (err) {
      await interaction.editReply(`❌ ${err instanceof Error ? err.message : String(err)}`);
    }
  },
};

export const productListCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('product-list')
    .setDescription('Xem danh sách sản phẩm của AngelOfBKM Store')
    .addStringOption((o) => o.setName('category').setDescription('Lọc theo danh mục (slug hoặc tên)').setRequired(false))
    .addBooleanOption((o) => o.setName('include_hidden').setDescription('Hiển thị cả sản phẩm đang tạm ẩn (Admin)').setRequired(false)),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    await interaction.deferReply();

    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const includeHidden =
      (interaction.options.getBoolean('include_hidden') ?? false) &&
      isAdminMember(interaction.member as GuildMember | null, settings);

    const products = await listProducts(ctx.prisma, {
      categorySlug: interaction.options.getString('category') || undefined,
      onlyAvailable: !includeHidden,
    });

    if (products.length === 0) {
      await interaction.editReply('📭 Hiện chưa có sản phẩm nào phù hợp trong danh mục này.');
      return;
    }

    const lines = products.slice(0, 25).map((p) => {
      const status = p.isAvailable ? '🟢' : '🔴';
      return `${status} \`${p.productCode}\` **${p.name}** — **${formatProductPrice(p.price)}**\n└ 📁 ${p.category.name} • 🔑 ${p.licenseType} • ${formatStockLabel(p.stockQuantity)}`;
    });

    const card = await buildStudioCard({
      settings,
      title: `🛍️ ${settings.storeName.toUpperCase()} – DANH MỤC SẢN PHẨM`,
      description: truncate(lines.join('\n\n'), 3500),
      bannerType: 'store',
      footer: `${settings.storeName} • Tổng cộng ${products.length} sản phẩm | Dùng /product-info để xem chi tiết`,
    });

    await interaction.editReply(asEditReplyPayload(card));
  },
};

export const productStockCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('product-stock')
    .setDescription('Quản lý số lượng tồn kho sản phẩm (Admin)')
    .addStringOption((o) => o.setName('product').setDescription('Mã sản phẩm (vd: PROD-0001)').setRequired(true))
    .addStringOption((o) =>
      o
        .setName('action')
        .setDescription('Thao tác tồn kho')
        .setRequired(true)
        .addChoices(
          { name: 'Set (Đặt số lượng, -1 = vô hạn)', value: 'set' },
          { name: 'Add (Cộng thêm)', value: 'add' },
          { name: 'Subtract (Trừ bớt)', value: 'subtract' },
        ),
    )
    .addIntegerOption((o) => o.setName('quantity').setDescription('Số lượng').setRequired(true).setMinValue(-1)),
  async execute(interaction, ctx) {
    if (!(await requireAdmin(interaction, ctx))) return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    try {
      const updated = await updateProductStock(
        ctx.prisma,
        interaction.options.getString('product', true),
        interaction.options.getString('action', true) as 'set' | 'add' | 'subtract',
        interaction.options.getInteger('quantity', true),
      );

      await dispatchSystemLog(ctx.prisma, ctx.client, {
        guildId: interaction.guildId!,
        category: 'ADMIN_ACTION_LOG',
        action: 'PRODUCT_STOCK_UPDATE',
        actorId: interaction.user.id,
        channelId: interaction.channelId,
        description: `Cập nhật tồn kho \`${updated.productCode}\` (${updated.name}) → ${formatStockLabel(updated.stockQuantity)}.`,
      });

      await interaction.editReply(
        `✅ Đã cập nhật tồn kho sản phẩm **${updated.name}** (\`${updated.productCode}\`): **${formatStockLabel(updated.stockQuantity)}**`,
      );
    } catch (err) {
      await interaction.editReply(`❌ ${err instanceof Error ? err.message : String(err)}`);
    }
  },
};

export const productInfoCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('product-info')
    .setDescription('Xem thông tin chi tiết một sản phẩm')
    .addStringOption((o) => o.setName('product').setDescription('Mã sản phẩm (vd: PROD-0001) hoặc tên').setRequired(true)),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    await interaction.deferReply();

    const product = await findProductByIdentifier(ctx.prisma, interaction.options.getString('product', true));
    if (!product) {
      await interaction.editReply('❌ Không tìm thấy sản phẩm tương ứng.');
      return;
    }

    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);
    const card = await buildStudioCard({
      settings,
      title: `🛍️ ${product.name}`,
      subtitle: `> 🆔 \`${product.productCode}\` • **${formatProductPrice(product.price)}**`,
      description: product.description,
      fields: [
        { label: '📁 **Danh mục**', value: product.category.name },
        { label: '🔑 **Loại License**', value: product.licenseType },
        { label: '📦 **Tồn kho**', value: formatStockLabel(product.stockQuantity) },
        { label: '🚚 **Bàn giao**', value: product.deliveryMethod },
        { label: '📌 **Trạng thái**', value: product.isAvailable ? '🟢 Đang mở bán' : '🔴 Ngưng bán' },
        { label: '📅 **Ngày tạo**', value: formatDateTimeVN(product.createdAt) },
      ],
      customImageUrl: product.imageUrl,
    });

    await interaction.editReply(asEditReplyPayload(card));
  },
};

export const productCategoryCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('product-category')
    .setDescription('Quản lý danh mục sản phẩm (Admin)')
    .addSubcommand((s) => s.setName('list').setDescription('Xem tất cả danh mục sản phẩm'))
    .addSubcommand((s) =>
      s
        .setName('add')
        .setDescription('Tạo danh mục sản phẩm mới')
        .addStringOption((o) => o.setName('name').setDescription('Tên danh mục').setRequired(true))
        .addStringOption((o) => o.setName('description').setDescription('Mô tả danh mục').setRequired(false)),
    )
    .addSubcommand((s) =>
      s
        .setName('toggle')
        .setDescription('Bật / tắt danh mục sản phẩm')
        .addStringOption((o) => o.setName('slug').setDescription('Slug danh mục').setRequired(true).addChoices(...categoryChoices))
        .addBooleanOption((o) => o.setName('enabled').setDescription('Bật hoặc tắt').setRequired(true)),
    ),
  async execute(interaction, ctx) {
    if (!interaction.guildId) return;
    const sub = interaction.options.getSubcommand();
    const settings = await getOrCreateSettings(ctx.prisma, interaction.guildId);

    if (sub === 'list') {
      const cats = await listProductCategories(ctx.prisma, false);
      const desc = cats
        .map((c) => `${c.enabled ? '🟢' : '🔴'} **${c.name}** (\`${c.slug}\`)${c.description ? ` — ${c.description}` : ''}`)
        .join('\n');
      const card = await buildStudioCard({
        settings,
        title: `📁 DANH MỤC SẢN PHẨM – ${settings.storeName.toUpperCase()}`,
        description: desc || 'Chưa có danh mục.',
      });
      await interaction.reply(asReplyPayload(card, true));
      return;
    }

    if (!(await requireAdmin(interaction, ctx))) return;

    try {
      if (sub === 'add') {
        const created = await createProductCategory(
          ctx.prisma,
          interaction.options.getString('name', true),
          interaction.options.getString('description') ?? undefined,
        );
        await interaction.reply({
          content: `✅ Đã tạo danh mục **${created.name}** (\`${created.slug}\`).`,
          flags: MessageFlags.Ephemeral,
        });
      } else if (sub === 'toggle') {
        const updated = await toggleProductCategory(
          ctx.prisma,
          interaction.options.getString('slug', true),
          interaction.options.getBoolean('enabled', true),
        );
        await interaction.reply({
          content: `✅ Danh mục **${updated.name}** hiện đang **${updated.enabled ? 'BẬT' : 'TẮT'}**.`,
          flags: MessageFlags.Ephemeral,
        });
      }
    } catch (err) {
      await interaction.reply({
        content: `❌ ${err instanceof Error ? err.message : String(err)}`,
        flags: MessageFlags.Ephemeral,
      });
    }
  },
};

export const productCommands: SlashCommand[] = [
  productAddCommand,
  productEditCommand,
  productRemoveCommand,
  productListCommand,
  productStockCommand,
  productInfoCommand,
  productCategoryCommand,
];
