import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const DEFAULT_PRODUCT_CATEGORIES = [
  { slug: 'launcher', name: 'LAUNCHER', description: 'Launcher FiveM / Game chính chủ AngelOfBKM Studio', sortOrder: 1 },
  { slug: 'script-other', name: 'SCRIPT-OTHER', description: 'FiveM Scripts & tính năng tối ưu cho server', sortOrder: 2 },
  { slug: 'maps-other', name: 'MAPS-OTHER', description: 'MLO, Maps & YMAP thiết kế độc quyền', sortOrder: 3 },
  { slug: 'ui-launcher-other', name: 'UI-LAUNCHER-OTHER', description: 'Giao diện UI Launcher & thiết kế đồ họa chuyên nghiệp', sortOrder: 4 },
  { slug: 'minecraft-modpack', name: 'MINECRAFT-MODPACK', description: 'Minecraft Modpack, plugin & gói cài đặt server', sortOrder: 5 },
  { slug: 'cay-thue', name: 'CÀY-THUÊ', description: 'Dịch vụ Cày Thuê uy tín, nhanh chóng, bảo mật', sortOrder: 6 },
  { slug: 'discord-bot', name: 'DISCORD-BOT', description: 'Discord Bot tùy chỉnh, quản lý Store & tự động hóa', sortOrder: 7 },
];

export const DEFAULT_TICKET_CATEGORIES = [
  {
    key: 'purchase',
    label: 'Mua hàng | Purchase',
    emoji: '🛒',
    description: 'Đặt mua sản phẩm, thanh toán QR tự động & nhận hóa đơn',
    namingFormat: 'purchase-{seq}',
    initialEmbedTitle: '🛒 ANGELOFBKM STORE – MUA HÀNG',
    initialEmbedDesc:
      'Chào mừng bạn đến với kênh mua hàng của **AngelOfBKM STUDIO**!\n\nVui lòng chọn sản phẩm bên dưới để xem thông tin chi tiết, xác nhận đơn hàng và thanh toán tự động qua mã QR.\n\n*Đội ngũ bán hàng sẽ hỗ trợ bạn ngay lập tức.*',
    embedColor: '#6D28D9',
    sortOrder: 1,
  },
  {
    key: 'technical',
    label: 'Hỗ trợ Kỹ Thuật | Technical Support',
    emoji: '🛠️',
    description: 'Hỗ trợ cài đặt, sửa lỗi kỹ thuật và bảo hành sản phẩm',
    namingFormat: 'technical-{seq}',
    initialEmbedTitle: '🛠️ ANGELOFBKM STORE – HỖ TRỢ KỸ THUẬT',
    initialEmbedDesc:
      'Cảm ơn bạn đã liên hệ bộ phận **Hỗ trợ Kỹ Thuật**.\n\nVui lòng cung cấp **Mã đơn hàng**, tên sản phẩm và ảnh chụp/log lỗi để kỹ thuật viên xử lý nhanh nhất.',
    embedColor: '#7C3AED',
    sortOrder: 2,
  },
  {
    key: 'refund',
    label: 'Refund | Hoàn tiền',
    emoji: '💸',
    description: 'Yêu cầu hoàn tiền, đối soát giao dịch hoặc xử lý lỗi thanh toán',
    namingFormat: 'refund-{seq}',
    initialEmbedTitle: '💸 ANGELOFBKM STORE – REFUND',
    initialEmbedDesc:
      'Chào mừng bạn đến với bộ phận **Hoàn tiền (Refund)**.\n\nVui lòng cung cấp **Mã đơn hàng**, **lý do yêu cầu hoàn tiền**, thông tin ngân hàng nhận lại tiền và bằng chứng liên quan để Ban Quản Trị kiểm tra và xử lý nhanh nhất.',
    embedColor: '#F59E0B',
    sortOrder: 3,
  },
];

export const DEFAULT_RECRUITMENT_POSITIONS = [
  { key: 'support-staff', name: 'Support Staff', description: 'Hỗ trợ khách hàng, xử lý ticket và tư vấn mua hàng' },
  { key: 'moderator', name: 'Moderator', description: 'Giữ gìn trật tự server, xử lý vi phạm và bảo vệ cộng đồng' },
  { key: 'developer', name: 'Developer', description: 'Phát triển FiveM Scripts, Discord Bots và hệ thống kỹ thuật' },
  { key: 'store-staff', name: 'Store Staff', description: 'Quản lý đơn hàng, bàn giao sản phẩm và chăm sóc khách hàng' },
];

export async function seedDefaults(client: PrismaClient, guildId?: string): Promise<void> {
  for (const cat of DEFAULT_PRODUCT_CATEGORIES) {
    await client.productCategory.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, description: cat.description, sortOrder: cat.sortOrder },
      create: cat,
    });
  }

  if (guildId) {
    await client.botSettings.upsert({
      where: { guildId },
      update: {},
      create: {
        guildId,
        storeName: process.env.STORE_NAME || 'AngelOfBKM Store',
        botName: process.env.BOT_NAME || 'AngelOfBKM',
        systemName: process.env.SYSTEM_NAME || 'AngelOfBKM Management System',
        storeLogoUrl: process.env.STORE_LOGO_URL || null,
        storeBannerUrl: process.env.STORE_BANNER_URL || null,
        ticketBannerUrl: process.env.TICKET_BANNER_URL || null,
        invoiceBannerUrl: process.env.INVOICE_BANNER_URL || null,
        feedbackBannerUrl: process.env.FEEDBACK_BANNER_URL || null,
        paymentProvider: process.env.PAYMENT_PROVIDER || 'SEPAY',
        bankName: process.env.BANK_NAME || 'MB Bank',
        bankBin: process.env.BANK_BIN || '970422',
        bankAccountNumber: process.env.BANK_ACCOUNT_NUMBER || '',
        bankAccountHolder: process.env.BANK_ACCOUNT_HOLDER || 'ANGELOFBKM STORE',
        qrMode: process.env.QR_MODE || 'EMV_LOCAL',
        fivemEnabled: process.env.FIVEM_ENABLED === 'true',
      },
    });

    for (const tc of DEFAULT_TICKET_CATEGORIES) {
      await client.ticketCategoryConfig.upsert({
        where: { guildId_key: { guildId, key: tc.key } },
        update: {},
        create: { guildId, ...tc },
      });
    }

    for (const pos of DEFAULT_RECRUITMENT_POSITIONS) {
      await client.recruitmentPosition.upsert({
        where: { guildId_key: { guildId, key: pos.key } },
        update: {},
        create: { guildId, ...pos },
      });
    }
  }
}

if (require.main === module) {
  const guildId = process.env.DISCORD_GUILD_ID;
  seedDefaults(prisma, guildId)
    .then(() => {
      console.log('✅ AngelOfBKM Store database seed completed.');
    })
    .catch((err) => {
      console.error('❌ Database seed failed:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
