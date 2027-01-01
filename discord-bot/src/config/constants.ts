export const TIMEZONE = 'Asia/Ho_Chi_Minh';

export const BRAND_DEFAULTS = {
  storeName: 'AngelOfBKM Store',
  botName: 'AngelOfBKM',
  systemName: 'AngelOfBKM Management System',
  colors: {
    primary: '#6D28D9',   // Dark Royal Purple
    secondary: '#18181B', // Deep Charcoal Black
    silver: '#C0C0D0',    // Metallic Silver
    white: '#F8FAFC',     // Pure Frost White
    success: '#10B981',   // Emerald Green
    warning: '#F59E0B',   // Amber Gold
    danger: '#EF4444',    // Crimson Red
    ticket: '#7C3AED',    // Vivid Dark Violet
    invoice: '#10B981',   // Verified Green
    feedback: '#8B5CF6',  // Luminous Purple
  },
} as const;

export const LICENSE_TYPES = ['1 Day', '1 Week', '1 Month', 'Lifetime'] as const;
export type LicenseType = (typeof LICENSE_TYPES)[number];

export const ORDER_STATUS = {
  PENDING: 'PENDING',
  PAID: 'PAID',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
  REFUNDED: 'REFUNDED',
} as const;
export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const TICKET_STATUS = {
  OPEN: 'OPEN',
  CLAIMED: 'CLAIMED',
  CLOSED: 'CLOSED',
  DELETED: 'DELETED',
} as const;
export type TicketStatus = (typeof TICKET_STATUS)[keyof typeof TICKET_STATUS];

export const APPLICATION_STATUS = {
  PENDING: 'PENDING',
  UNDER_REVIEW: 'UNDER_REVIEW',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const;
export type ApplicationStatus = (typeof APPLICATION_STATUS)[keyof typeof APPLICATION_STATUS];

export const LOG_CATEGORIES = {
  MESSAGE_LOG: { key: 'MESSAGE_LOG', label: 'Message Logs', emoji: '💬' },
  MESSAGE_EDIT: { key: 'MESSAGE_EDIT', label: 'Message Edit Logs', emoji: '✏️' },
  MESSAGE_DELETE: { key: 'MESSAGE_DELETE', label: 'Message Delete Logs', emoji: '🗑️' },
  MEMBER_JOIN: { key: 'MEMBER_JOIN', label: 'Member Join Logs', emoji: '📥' },
  MEMBER_LEAVE: { key: 'MEMBER_LEAVE', label: 'Member Leave Logs', emoji: '📤' },
  ROLE_LOG: { key: 'ROLE_LOG', label: 'Role Logs', emoji: '🎭' },
  CHANNEL_LOG: { key: 'CHANNEL_LOG', label: 'Channel Logs', emoji: '📁' },
  BAN_LOG: { key: 'BAN_LOG', label: 'Ban Logs', emoji: '🔨' },
  KICK_LOG: { key: 'KICK_LOG', label: 'Kick Logs', emoji: '👢' },
  TIMEOUT_LOG: { key: 'TIMEOUT_LOG', label: 'Timeout Logs', emoji: '⏳' },
  TICKET_LOG: { key: 'TICKET_LOG', label: 'Ticket Logs', emoji: '🎫' },
  PURCHASE_LOG: { key: 'PURCHASE_LOG', label: 'Purchase Logs', emoji: '🛒' },
  PAYMENT_LOG: { key: 'PAYMENT_LOG', label: 'Payment Logs', emoji: '💳' },
  FEEDBACK_LOG: { key: 'FEEDBACK_LOG', label: 'Feedback Logs', emoji: '⭐' },
  RECRUITMENT_LOG: { key: 'RECRUITMENT_LOG', label: 'Recruitment Logs', emoji: '👥' },
  STAFF_LOG: { key: 'STAFF_LOG', label: 'Staff Logs', emoji: '🛡️' },
  ADMIN_ACTION_LOG: { key: 'ADMIN_ACTION_LOG', label: 'Admin Action Logs', emoji: '⚙️' },
  ANTIRAID_LOG: { key: 'ANTIRAID_LOG', label: 'Anti-Raid Logs', emoji: '🚨' },
} as const;

export type LogCategoryKey = keyof typeof LOG_CATEGORIES;

export const FIVEM_SUBMISSION_TYPES = {
  WHITELIST: { key: 'WHITELIST', label: 'Whitelist Application | Đơn xin Whitelist', emoji: '📋' },
  LSPD: { key: 'LSPD', label: 'LSPD Recruitment | Tuyển dụng LSPD', emoji: '🚓' },
  EMS: { key: 'EMS', label: 'EMS Recruitment | Tuyển dụng EMS', emoji: '🚑' },
  FIVEM_STAFF: { key: 'FIVEM_STAFF', label: 'FiveM Staff Recruitment | Tuyển Staff RP', emoji: '🛡️' },
  CHARACTER_REG: { key: 'CHARACTER_REG', label: 'Character Registration | Đăng ký nhân vật', emoji: '🪪' },
  PLAYER_REPORT: { key: 'PLAYER_REPORT', label: 'Player Report | Tố cáo người chơi', emoji: '⚠️' },
  VIOLATION_REPORT: { key: 'VIOLATION_REPORT', label: 'Violation Report | Báo cáo vi phạm RP', emoji: '🚨' },
  BAN_APPEAL: { key: 'BAN_APPEAL', label: 'Ban Appeal | Kháng cáo lệnh cấm', emoji: '⚖️' },
} as const;

export type FiveMSubmissionType = keyof typeof FIVEM_SUBMISSION_TYPES;

export const DEFAULT_PRODUCT_CATEGORIES = [
  {
    slug: 'launcher',
    name: 'LAUNCHER',
    emoji: '📁',
    envKey: 'ROOM_LAUNCHER_ID',
    description: 'Launcher FiveM / Game chính chủ AngelOfBKM Studio',
    sortOrder: 1,
  },
  {
    slug: 'script-other',
    name: 'SCRIPT-OTHER',
    emoji: '📁',
    envKey: 'ROOM_SCRIPT_OTHER_ID',
    description: 'FiveM Scripts & tính năng tối ưu cho server',
    sortOrder: 2,
  },
  {
    slug: 'maps-other',
    name: 'MAPS-OTHER',
    emoji: '📁',
    envKey: 'ROOM_MAPS_OTHER_ID',
    description: 'MLO, Maps & YMAP thiết kế độc quyền',
    sortOrder: 3,
  },
  {
    slug: 'ui-launcher-other',
    name: 'UI-LAUNCHER-OTHER',
    emoji: '📁',
    envKey: 'ROOM_UI_LAUNCHER_OTHER_ID',
    description: 'Giao diện UI Launcher & thiết kế đồ họa chuyên nghiệp',
    sortOrder: 4,
  },
  {
    slug: 'minecraft-modpack',
    name: 'MINECRAFT-MODPACK',
    emoji: '📁',
    envKey: 'ROOM_MINECRAFT_MODPACK_ID',
    description: 'Minecraft Modpack, plugin & gói cài đặt server',
    sortOrder: 5,
  },
  {
    slug: 'cay-thue',
    name: 'CÀY-THUÊ',
    emoji: '🎮',
    envKey: 'ROOM_CAY_THUE_ID',
    description: 'Dịch vụ Cày Thuê uy tín, nhanh chóng, bảo mật',
    sortOrder: 6,
  },
  {
    slug: 'discord-bot',
    name: 'DISCORD-BOT',
    emoji: '🤖',
    envKey: 'ROOM_DISCORD_BOT_ID',
    description: 'Discord Bot tùy chỉnh, quản lý Store & tự động hóa',
    sortOrder: 7,
  },
] as const;

export type StorefrontCategorySlug = (typeof DEFAULT_PRODUCT_CATEGORIES)[number]['slug'];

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
] as const;

export const DEFAULT_RECRUITMENT_POSITIONS = [
  { key: 'support-staff', name: 'Support Staff', description: 'Hỗ trợ khách hàng, xử lý ticket và tư vấn mua hàng' },
  { key: 'moderator', name: 'Moderator', description: 'Giữ gìn trật tự server, xử lý vi phạm và bảo vệ cộng đồng' },
  { key: 'developer', name: 'Developer', description: 'Phát triển FiveM Scripts, Discord Bots và hệ thống kỹ thuật' },
  { key: 'store-staff', name: 'Store Staff', description: 'Quản lý đơn hàng, bàn giao sản phẩm và chăm sóc khách hàng' },
] as const;

export const CUSTOM_IDS = {
  TICKET_CREATE_SELECT: 'ticket:create_select',
  TICKET_CLOSE: 'ticket:close',
  TICKET_CLOSE_MODAL: 'ticket:close_modal',
  TICKET_REOPEN: 'ticket:reopen',
  TICKET_ADD_MEMBER: 'ticket:add_member',
  TICKET_ADD_MEMBER_SELECT: 'ticket:add_member_select',
  TICKET_REMOVE_MEMBER: 'ticket:remove_member',
  TICKET_REMOVE_MEMBER_SELECT: 'ticket:remove_member_select',
  TICKET_CLAIM: 'ticket:claim',
  TICKET_TRANSCRIPT: 'ticket:transcript',
  TICKET_DELETE: 'ticket:delete',
  TICKET_DELETE_CONFIRM: 'ticket:delete_confirm',
  TICKET_DELETE_CANCEL: 'ticket:delete_cancel',

  ORDER_CATEGORY_SELECT: 'order:category_select',
  ORDER_PRODUCT_SELECT: 'order:product_select',
  ORDER_CONFIRM: 'order:confirm', // order:confirm:{productId}
  ORDER_ROOM_REQUEST: 'order:room_request', // order:room_request:{slug}:{itemId}
  ORDER_CANCEL_DRAFT: 'order:cancel_draft',
  ORDER_SHOW_QR: 'order:show_qr', // order:show_qr:{orderCode}
  ORDER_VERIFY_SEPAY: 'order:verify_sepay', // order:verify_sepay:{orderCode}
  ORDER_NEW_SELECT: 'order:new_select',
  ORDER_STAFF_CREATE_BTN: 'order:staff_create_btn',
  ORDER_STAFF_CREATE_MODAL: 'order:staff_create_modal',

  FEEDBACK_OPEN_MODAL: 'feedback:open_modal',
  FEEDBACK_SUBMIT_MODAL: 'feedback:submit_modal',

  RECRUITMENT_APPLY: 'recruitment:apply',
  RECRUITMENT_POSITION_SELECT: 'recruitment:position_select',
  RECRUITMENT_MODAL: 'recruitment:modal', // recruitment:modal:{positionKey?}
  RECRUITMENT_APPROVE: 'recruitment:approve', // recruitment:approve:{appId}
  RECRUITMENT_REJECT: 'recruitment:reject', // recruitment:reject:{appId}
  RECRUITMENT_REJECT_MODAL: 'recruitment:reject_modal', // recruitment:reject_modal:{appId}
  RECRUITMENT_PENDING: 'recruitment:pending', // recruitment:pending:{appId}

  ROLE_BUTTON: 'role:btn', // role:btn:{roleId}
  ROLE_SELECT: 'role:select', // role:select:{panelId}
  ROLE_VERIFY: 'role:verify',

  FIVEM_SELECT: 'fivem:select',
  FIVEM_MODAL: 'fivem:modal', // fivem:modal:{type}
  FIVEM_APPROVE: 'fivem:approve', // fivem:approve:{subId}
  FIVEM_REJECT: 'fivem:reject', // fivem:reject:{subId}
  FIVEM_REJECT_MODAL: 'fivem:reject_modal', // fivem:reject_modal:{subId}
  FIVEM_PENDING: 'fivem:pending', // fivem:pending:{subId}

  ANTIRAID_UNLOCK: 'antiraid:unlock',
} as const;
