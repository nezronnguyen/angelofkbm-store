import crypto from 'crypto';
import { Client } from 'discord.js';
import { Invoice, Order, Prisma, PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { ORDER_STATUS } from '../../config/constants';
import { env } from '../../config/env';
import { nextSequence } from '../../database/prisma';
import { formatDateCompactVN, formatDateTimeVN } from '../../utils/time';
import { formatVND } from '../../utils/format';
import { logger } from '../../utils/logger';
import { dispatchSystemLog } from '../logging/loggingService';
import { deliverPurchaseInvoice } from '../invoices/invoiceService';
import { retrieveSePayOrderStatus } from './sepayPgService';

export const SePayIpnSchema = z.object({
  timestamp: z.union([z.string(), z.number()]).optional(),
  notification_type: z.string().min(1),
  order: z
    .object({
      id: z.union([z.string(), z.number()]).optional(),
      order_id: z.string().optional(),
      order_invoice_number: z.string().min(1),
      order_amount: z.coerce.number().positive(),
      order_currency: z.string().optional().default('VND'),
      order_status: z.string().optional(),
      order_description: z.string().optional(),
    })
    .optional(),
  transaction: z
    .object({
      id: z.union([z.string(), z.number()]).optional(),
      transaction_id: z.string().optional(),
      payment_method: z.string().optional(),
      transaction_amount: z.coerce.number().positive().optional(),
      transaction_status: z.string().optional(),
    })
    .optional(),
});

export const SePayWebhookSchema = z.object({
  id: z.union([z.string(), z.number()]).transform((v) => String(v)),
  gateway: z.string().optional().default('Bank'),
  transactionDate: z.string().optional(),
  accountNumber: z.string().optional(),
  subAccount: z.string().nullable().optional(),
  transferType: z.string().optional().default('in'),
  transferAmount: z.coerce.number().int().positive(),
  accumulated: z.coerce.number().optional(),
  code: z.string().nullable().optional(),
  content: z.string().min(1),
  referenceCode: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
});

export type IncomingPaymentWebhook = z.infer<typeof SePayWebhookSchema>;

export interface PaymentVerificationResult {
  ok: boolean;
  code:
    | 'COMPLETED'
    | 'IGNORED_OUTGOING'
    | 'DUPLICATE_TRANSACTION'
    | 'ORDER_NOT_FOUND'
    | 'ORDER_NOT_PENDING'
    | 'AMOUNT_MISMATCH'
    | 'INVALID_PAYLOAD';
  message: string;
  order?: Order;
  invoice?: Invoice;
}

/**
 * Constant-time webhook authentication verifier.
 * Supports:
 * - SePay header: Authorization: Apikey <SECRET>
 * - Generic Bearer: Authorization: Bearer <SECRET>
 * - Direct header: x-webhook-secret: <SECRET>
 * - HMAC-SHA256: x-webhook-signature: <hex> over rawBody
 */
export function verifyWebhookSignature(
  headers: Record<string, string | string[] | undefined>,
  rawBody: string,
  expectedSecret: string = env.PAYMENT_WEBHOOK_SECRET || env.PAYMENT_API_KEY,
): boolean {
  if (!expectedSecret || expectedSecret.trim().length === 0) {
    return false;
  }

  const getHeader = (name: string): string | undefined => {
    const val = headers[name.toLowerCase()];
    return Array.isArray(val) ? val[0] : val;
  };

  const timingSafeEqualStr = (a: string, b: string): boolean => {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  };

  const authHeader = getHeader('authorization');
  if (authHeader) {
    const match = authHeader.match(/^(?:Apikey|Bearer)\s+(.+)$/i);
    if (match && timingSafeEqualStr(match[1].trim(), expectedSecret)) {
      return true;
    }
  }

  const directSecret =
    getHeader('x-secret-key') || getHeader('x-webhook-secret') || getHeader('x-api-key');
  if (directSecret && timingSafeEqualStr(directSecret.trim(), expectedSecret)) {
    return true;
  }

  const hmacSig =
    getHeader('x-sepay-signature') || getHeader('x-webhook-signature') || getHeader('x-hub-signature-256');
  if (hmacSig) {
    const cleanSig = hmacSig.replace(/^sha256=/i, '').trim();
    const expectedHmac = crypto.createHmac('sha256', expectedSecret).update(rawBody).digest('hex');
    if (timingSafeEqualStr(cleanSig.toLowerCase(), expectedHmac.toLowerCase())) {
      return true;
    }
  }

  return false;
}

/**
 * Extracts normalized transfer key (e.g. AOBKM202612300001) from bank memo content.
 */
export function extractOrderMatchKeys(content: string): { compactCode?: string; formattedCode?: string; transferContent?: string } {
  const upper = content.toUpperCase();
  // Match either AOBKM-20261230-0001 or AOBKM202612300001
  const match = upper.match(/AOBKM[- ]?(\d{8})[- ]?(\d{4,6})/);
  if (!match) return {};
  const datePart = match[1];
  const seqPart = match[2];
  return {
    compactCode: `AOBKM${datePart}${seqPart}`,
    formattedCode: `AOBKM-${datePart}-${seqPart}`,
    transferContent: `ANGEL AOBKM${datePart}${seqPart}`,
  };
}

async function resolveLogGuildId(prisma: PrismaClient): Promise<string | null> {
  const logCfg = await prisma.logConfig.findFirst({
    where: { category: 'PAYMENT_LOG', enabled: true },
    select: { guildId: true },
  });
  if (logCfg) return logCfg.guildId;
  const fromEnv = (process.env.DISCORD_GUILD_ID || env.DISCORD_GUILD_ID || '').trim();
  if (fromEnv) return fromEnv;
  const anySettings = await prisma.botSettings.findFirst({ select: { guildId: true } });
  return anySettings?.guildId ?? null;
}

/**
 * Processes an authenticated incoming bank payment webhook with full transaction safety,
 * duplicate protection, and exact amount validation.
 */
export async function processPaymentWebhook(
  prisma: PrismaClient,
  client: Client | null,
  rawPayload: unknown,
  provider: string = env.PAYMENT_PROVIDER,
): Promise<PaymentVerificationResult> {
  const parsed = SePayWebhookSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      ok: false,
      code: 'INVALID_PAYLOAD',
      message: `Payload không hợp lệ: ${parsed.error.issues.map((i) => i.message).join('; ')}`,
    };
  }

  const data = parsed.data;
  if (data.transferType.toLowerCase() !== 'in') {
    return {
      ok: true,
      code: 'IGNORED_OUTGOING',
      message: 'Bỏ qua giao dịch tiền ra (transferType != in).',
    };
  }

  const providerTxId = `${provider.toUpperCase()}:${data.id}`;

  logger.info(
    `💰 [${provider.toUpperCase()} TIỀN VÀO] +${formatVND(data.transferAmount, 'VNĐ')} | Bank: ${data.gateway} | STK: ${data.accountNumber || 'N/A'} | Nội dung: "${data.content}" | Ref: ${providerTxId}`,
  );

  // 1. Check duplicate transaction before doing anything else
  const existingTx = await prisma.transaction.findUnique({ where: { providerTxId } });
  if (existingTx) {
    logger.warn('Duplicate payment webhook blocked', { providerTxId });
    return {
      ok: false,
      code: 'DUPLICATE_TRANSACTION',
      message: `Giao dịch ${providerTxId} đã được xử lý trước đó.`,
    };
  }

  // 2. Match transfer content to Order
  const keys = extractOrderMatchKeys(data.content);
  const order = keys.formattedCode
    ? await prisma.order.findFirst({
        where: {
          OR: [
            { orderCode: keys.formattedCode },
            { transferContent: keys.transferContent },
          ],
        },
      })
    : null;

  if (!order) {
    await prisma.transaction
      .create({
        data: {
          provider: provider.toUpperCase(),
          providerTxId,
          amount: data.transferAmount,
          transferContent: data.content,
          bankName: data.gateway,
          accountNumber: data.accountNumber || null,
          rawPayload: JSON.stringify(data),
          status: 'FAILED',
        },
      })
      .catch(() => null);

    const logGuildId = await resolveLogGuildId(prisma);
    if (logGuildId) {
      await dispatchSystemLog(prisma, client, {
        guildId: logGuildId,
        category: 'PAYMENT_LOG',
        action: 'INCOMING_TRANSFER_UNMATCHED',
        result: 'INFO',
        title: `💰 BIẾN ĐỘNG SỐ DƯ – NHẬN +${formatVND(data.transferAmount, 'VNĐ')}`,
        description: `Tài khoản vừa nhận được tiền chuyển khoản mới qua **${provider.toUpperCase()}**.\nℹ️ *Không khớp mã đơn hàng nào (Chuyển khoản tự do / Giao dịch thử nghiệm).*`,
        fields: [
          { name: '💵 Số tiền nhận', value: `**+${formatVND(data.transferAmount, 'VNĐ')}**`, inline: true },
          { name: '🏦 Ngân hàng', value: data.gateway || 'Bank', inline: true },
          { name: '🔢 Số tài khoản', value: `\`${data.accountNumber || 'N/A'}\``, inline: true },
          { name: '📝 Nội dung chuyển khoản', value: `\`${data.content}\``, inline: false },
          { name: '🔑 Mã giao dịch', value: `\`${providerTxId}\``, inline: true },
          { name: '📅 Thời gian GD', value: data.transactionDate || formatDateTimeVN(), inline: true },
        ],
      });
    }

    return {
      ok: false,
      code: 'ORDER_NOT_FOUND',
      message: `Không tìm thấy đơn hàng khớp với nội dung: "${data.content}".`,
    };
  }

  // 3. Ensure order is still PENDING
  if (order.status !== ORDER_STATUS.PENDING) {
    await prisma.transaction
      .create({
        data: {
          provider: provider.toUpperCase(),
          providerTxId,
          orderId: order.id,
          amount: data.transferAmount,
          transferContent: data.content,
          bankName: data.gateway,
          accountNumber: data.accountNumber || null,
          rawPayload: JSON.stringify(data),
          status: 'DUPLICATE',
        },
      })
      .catch(() => null);

    await dispatchSystemLog(prisma, client, {
      guildId: order.guildId,
      category: 'PAYMENT_LOG',
      action: 'INCOMING_TRANSFER_ORDER_NOT_PENDING',
      targetId: order.userId,
      channelId: order.channelId,
      result: 'WARNING',
      title: `💰 BIẾN ĐỘNG SỐ DƯ – NHẬN +${formatVND(data.transferAmount, 'VNĐ')} (CẢNH BÁO)`,
      description: `Nhận được tiền cho đơn \`${order.orderCode}\`, nhưng đơn hàng hiện ở trạng thái **${order.status}** (không tự động duyệt lại).`,
      fields: [
        { name: '💵 Số tiền nhận', value: `**+${formatVND(data.transferAmount, 'VNĐ')}**`, inline: true },
        { name: '🏦 Ngân hàng', value: data.gateway || 'Bank', inline: true },
        { name: '📝 Nội dung CK', value: `\`${data.content}\``, inline: false },
        { name: '🔑 Mã giao dịch', value: `\`${providerTxId}\``, inline: true },
      ],
    });

    return {
      ok: false,
      code: 'ORDER_NOT_PENDING',
      message: `Đơn hàng ${order.orderCode} hiện ở trạng thái ${order.status}, không thể xác nhận lại.`,
      order,
    };
  }

  // 4. Verify exact payment amount (default tolerance = 0)
  const tolerance = env.PAYMENT_AMOUNT_TOLERANCE;
  const amountDiff = Math.abs(data.transferAmount - order.amount);
  if (amountDiff > tolerance) {
    await prisma.transaction.create({
      data: {
        provider: provider.toUpperCase(),
        providerTxId,
        orderId: order.id,
        amount: data.transferAmount,
        transferContent: data.content,
        bankName: data.gateway,
        accountNumber: data.accountNumber || null,
        rawPayload: JSON.stringify(data),
        status: 'AMOUNT_MISMATCH',
      },
    });

    await dispatchSystemLog(prisma, client, {
      guildId: order.guildId,
      category: 'PAYMENT_LOG',
      action: 'AMOUNT_MISMATCH',
      targetId: order.userId,
      channelId: order.channelId,
      result: 'WARNING',
      title: `💰 BIẾN ĐỘNG SỐ DƯ – NHẬN +${formatVND(data.transferAmount, 'VNĐ')} (SAI SỐ TIỀN)`,
      description: `Nhận được tiền chuyển khoản cho đơn \`${order.orderCode}\` nhưng **số tiền không khớp**!`,
      fields: [
        { name: '💰 Cần thanh toán', value: formatVND(order.amount, 'VNĐ'), inline: true },
        { name: '💵 Thực nhận', value: `**+${formatVND(data.transferAmount, 'VNĐ')}**`, inline: true },
        { name: '🏦 Ngân hàng', value: data.gateway || 'Bank', inline: true },
        { name: '📝 Nội dung', value: `\`${data.content}\``, inline: false },
      ],
    });

    return {
      ok: false,
      code: 'AMOUNT_MISMATCH',
      message: `Sai số tiền cho đơn ${order.orderCode}: yêu cầu ${order.amount}, thực nhận ${data.transferAmount}.`,
      order,
    };
  }

  // 5. Atomic database transaction: lock & complete order, create Transaction + Invoice, decrement stock, update User totals
  try {
    const completion = await completeOrderAtomically(prisma, {
      orderId: order.id,
      provider: provider.toUpperCase(),
      providerTxId,
      amount: data.transferAmount,
      transferContent: data.content,
      bankName: data.gateway,
      accountNumber: data.accountNumber || null,
      rawPayload: JSON.stringify(data),
      verifiedBy: `WEBHOOK:${provider.toUpperCase()}`,
    });

    if (!completion) {
      return {
        ok: false,
        code: 'ORDER_NOT_PENDING',
        message: `Đơn hàng ${order.orderCode} đã được xử lý đồng thời bởi yêu cầu khác.`,
      };
    }

    await deliverPurchaseInvoice(prisma, client, completion.order, completion.invoice, {
      provider: provider.toUpperCase(),
      providerTxId,
      bankName: data.gateway,
      accountNumber: data.accountNumber || null,
    });

    return {
      ok: true,
      code: 'COMPLETED',
      message: `Đơn hàng ${completion.order.orderCode} đã được xác nhận thanh toán thành công.`,
      order: completion.order,
      invoice: completion.invoice,
    };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return {
        ok: false,
        code: 'DUPLICATE_TRANSACTION',
        message: `Giao dịch hoặc hóa đơn cho đơn ${order.orderCode} đã tồn tại.`,
      };
    }
    throw err;
  }
}

/**
 * Processes SePay Payment Gateway IPN webhook notifications (ORDER_PAID, TRANSACTION_VOID, etc.).
 */
export async function processSePayIpnWebhook(
  prisma: PrismaClient,
  client: Client | null,
  rawPayload: unknown,
): Promise<PaymentVerificationResult> {
  const parsed = SePayIpnSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      ok: false,
      code: 'INVALID_PAYLOAD',
      message: `IPN Payload không hợp lệ: ${parsed.error.issues.map((i) => i.message).join('; ')}`,
    };
  }

  const data = parsed.data;
  const type = data.notification_type.toUpperCase();

  if (type !== 'ORDER_PAID') {
    if (data.order?.order_invoice_number) {
      const targetOrder = await prisma.order.findUnique({
        where: { orderCode: data.order.order_invoice_number.trim().toUpperCase() },
      });
      if (targetOrder) {
        await dispatchSystemLog(prisma, client, {
          guildId: targetOrder.guildId,
          category: 'PAYMENT_LOG',
          action: `SEPAY_IPN_${type}`,
          targetId: targetOrder.userId,
          channelId: targetOrder.channelId,
          result: 'INFO',
          description: `Nhận thông báo SePay IPN \`${type}\` cho đơn \`${targetOrder.orderCode}\`.`,
        });
      }
    }
    return {
      ok: true,
      code: 'IGNORED_OUTGOING',
      message: `Đã ghi nhận sự kiện SePay IPN: ${type}.`,
    };
  }

  if (!data.order) {
    return { ok: false, code: 'INVALID_PAYLOAD', message: 'Thiếu thông tin order trong SePay IPN.' };
  }

  const invoiceNo = data.order.order_invoice_number.trim().toUpperCase();
  const txIdRaw =
    data.transaction?.transaction_id ||
    (data.transaction?.id !== undefined ? String(data.transaction.id) : undefined) ||
    data.order.order_id ||
    invoiceNo;
  const providerTxId = `SEPAY_PG:${txIdRaw}`;

  const existingTx = await prisma.transaction.findUnique({ where: { providerTxId } });
  if (existingTx) {
    logger.warn('Duplicate SePay PG IPN blocked', { providerTxId });
    return {
      ok: false,
      code: 'DUPLICATE_TRANSACTION',
      message: `Giao dịch SePay PG ${providerTxId} đã được xử lý trước đó.`,
    };
  }

  const order = await prisma.order.findUnique({ where: { orderCode: invoiceNo } });
  if (!order) {
    return {
      ok: false,
      code: 'ORDER_NOT_FOUND',
      message: `Không tìm thấy đơn hàng ${invoiceNo}.`,
    };
  }

  if (order.status !== ORDER_STATUS.PENDING) {
    return {
      ok: false,
      code: 'ORDER_NOT_PENDING',
      message: `Đơn hàng ${order.orderCode} hiện ở trạng thái ${order.status}.`,
      order,
    };
  }

  const paidAmount = Math.round(data.transaction?.transaction_amount ?? data.order.order_amount);
  if (Math.abs(paidAmount - order.amount) > env.PAYMENT_AMOUNT_TOLERANCE) {
    await prisma.transaction.create({
      data: {
        provider: 'SEPAY_PG',
        providerTxId,
        orderId: order.id,
        amount: paidAmount,
        transferContent: order.transferContent,
        bankName: data.transaction?.payment_method || 'SEPAY_PG',
        rawPayload: JSON.stringify(data),
        status: 'AMOUNT_MISMATCH',
      },
    });
    return {
      ok: false,
      code: 'AMOUNT_MISMATCH',
      message: `Sai số tiền cho đơn ${order.orderCode}: yêu cầu ${order.amount}, thực nhận ${paidAmount}.`,
      order,
    };
  }

  try {
    const completion = await completeOrderAtomically(prisma, {
      orderId: order.id,
      provider: 'SEPAY_PG',
      providerTxId,
      amount: paidAmount,
      transferContent: order.transferContent,
      bankName: data.transaction?.payment_method || 'SePay Gateway',
      accountNumber: null,
      rawPayload: JSON.stringify(data),
      verifiedBy: 'WEBHOOK:SEPAY_PG_IPN',
    });

    if (!completion) {
      return {
        ok: false,
        code: 'ORDER_NOT_PENDING',
        message: `Đơn hàng ${order.orderCode} đã được xử lý đồng thời.`,
      };
    }

    await deliverPurchaseInvoice(prisma, client, completion.order, completion.invoice, {
      provider: 'SEPAY_PG',
      providerTxId,
    });

    return {
      ok: true,
      code: 'COMPLETED',
      message: `Đơn hàng ${completion.order.orderCode} đã xác nhận thành công qua SePay IPN.`,
      order: completion.order,
      invoice: completion.invoice,
    };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return {
        ok: false,
        code: 'DUPLICATE_TRANSACTION',
        message: `Giao dịch hoặc hóa đơn cho đơn ${order.orderCode} đã tồn tại.`,
      };
    }
    throw err;
  }
}

/**
 * Actively queries SePay Payment Gateway API via sepay-pg-node to verify an order
 * (useful on local machines before a public IPN webhook URL is configured).
 */
export async function verifyOrderViaSePayApi(
  prisma: PrismaClient,
  client: Client | null,
  orderCode: string,
): Promise<PaymentVerificationResult> {
  const normalized = orderCode.trim().toUpperCase();
  const order = await prisma.order.findUnique({ where: { orderCode: normalized } });
  if (!order) {
    return { ok: false, code: 'ORDER_NOT_FOUND', message: `Không tìm thấy đơn hàng \`${normalized}\`.` };
  }
  if (order.status !== ORDER_STATUS.PENDING) {
    return {
      ok: false,
      code: 'ORDER_NOT_PENDING',
      message: `Đơn hàng \`${order.orderCode}\` hiện đang ở trạng thái **${order.status}**.`,
      order,
    };
  }

  const remote = await retrieveSePayOrderStatus(order.orderCode);
  if (!remote.found || !remote.paid) {
    return {
      ok: false,
      code: 'ORDER_NOT_PENDING',
      message: `SePay chưa ghi nhận thanh toán hoàn tất cho đơn \`${order.orderCode}\` (Trạng thái SePay: \`${remote.orderStatus}\`).`,
      order,
    };
  }

  if (remote.amount > 0 && Math.abs(remote.amount - order.amount) > env.PAYMENT_AMOUNT_TOLERANCE) {
    return {
      ok: false,
      code: 'AMOUNT_MISMATCH',
      message: `Số tiền từ SePay (${remote.amount}) không khớp với giá đơn hàng (${order.amount}).`,
      order,
    };
  }

  const providerTxId = `SEPAY_PG:${remote.providerOrderId}`;
  const completion = await completeOrderAtomically(prisma, {
    orderId: order.id,
    provider: 'SEPAY_PG',
    providerTxId,
    amount: order.amount,
    transferContent: order.transferContent,
    bankName: 'SePay Payment Gateway',
    accountNumber: null,
    rawPayload: JSON.stringify(remote.raw),
    verifiedBy: 'API:SEPAY_PG_RETRIEVE',
  });

  if (!completion) {
    return {
      ok: false,
      code: 'ORDER_NOT_PENDING',
      message: `Đơn hàng \`${order.orderCode}\` đã được xử lý trước đó.`,
    };
  }

  await deliverPurchaseInvoice(prisma, client, completion.order, completion.invoice, {
    provider: 'SEPAY_PG',
    providerTxId,
  });

  return {
    ok: true,
    code: 'COMPLETED',
    message: `✅ Đã xác minh thanh toán thành công qua SePay cho đơn \`${completion.order.orderCode}\`!`,
    order: completion.order,
    invoice: completion.invoice,
  };
}

/**
 * Authorized Administrator manual payment confirmation (never auto-triggered by screenshots).
 */
export async function confirmOrderManually(
  prisma: PrismaClient,
  client: Client | null,
  orderCode: string,
  adminUserId: string,
  note?: string,
): Promise<{ order: Order; invoice: Invoice }> {
  const order = await prisma.order.findUnique({ where: { orderCode: orderCode.trim().toUpperCase() } });
  if (!order) throw new Error(`Không tìm thấy đơn hàng \`${orderCode}\`.`);
  if (order.status !== ORDER_STATUS.PENDING) {
    throw new Error(`Đơn hàng \`${order.orderCode}\` hiện ở trạng thái \`${order.status}\`, không thể xác nhận thanh toán.`);
  }

  const providerTxId = `MANUAL:${order.orderCode}:${Date.now()}`;
  const completion = await completeOrderAtomically(prisma, {
    orderId: order.id,
    provider: 'MANUAL_ADMIN',
    providerTxId,
    amount: order.amount,
    transferContent: order.transferContent,
    bankName: 'Manual Verification',
    accountNumber: null,
    rawPayload: JSON.stringify({ confirmedBy: adminUserId, note: note || null }),
    verifiedBy: adminUserId,
    notes: note,
  });

  if (!completion) {
    throw new Error(`Đơn hàng \`${order.orderCode}\` đã thay đổi trạng thái trong lúc xử lý.`);
  }

  await deliverPurchaseInvoice(prisma, client, completion.order, completion.invoice, {
    provider: 'MANUAL_ADMIN',
    providerTxId,
    verifiedBy: adminUserId,
  });

  return completion;
}

export async function updateOrderStatusAdmin(
  prisma: PrismaClient,
  client: Client | null,
  orderCode: string,
  targetStatus: 'CANCELLED' | 'REFUNDED' | 'FAILED',
  adminUserId: string,
  reason?: string,
): Promise<Order> {
  const order = await prisma.order.findUnique({ where: { orderCode: orderCode.trim().toUpperCase() } });
  if (!order) throw new Error(`Không tìm thấy đơn hàng \`${orderCode}\`.`);

  if (targetStatus === 'REFUNDED' && order.status !== ORDER_STATUS.PAID) {
    throw new Error('Chỉ có thể hoàn tiền (REFUNDED) cho đơn hàng đã thanh toán (PAID).');
  }
  if ((targetStatus === 'CANCELLED' || targetStatus === 'FAILED') && order.status !== ORDER_STATUS.PENDING) {
    throw new Error(`Chỉ có thể chuyển sang ${targetStatus} khi đơn hàng đang ở trạng thái PENDING.`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const now = new Date();
    const nextOrder = await tx.order.update({
      where: { id: order.id },
      data: {
        status: targetStatus,
        notes: reason || order.notes,
        ...(targetStatus === 'CANCELLED' ? { cancelledAt: now } : {}),
        ...(targetStatus === 'REFUNDED' ? { refundedAt: now } : {}),
      },
    });

    if (targetStatus === 'REFUNDED') {
      await tx.user.update({
        where: { discordId: order.userId },
        data: {
          totalSpent: { decrement: Math.min(order.amount, (await tx.user.findUnique({ where: { discordId: order.userId } }))?.totalSpent ?? order.amount) },
          completedOrders: { decrement: 1 },
        },
      });
      await tx.transaction.updateMany({
        where: { orderId: order.id, status: 'PAID' },
        data: { status: 'REFUNDED' },
      });
    }

    return nextOrder;
  });

  await dispatchSystemLog(prisma, client, {
    guildId: order.guildId,
    category: 'PAYMENT_LOG',
    action: `ORDER_${targetStatus}`,
    actorId: adminUserId,
    targetId: order.userId,
    channelId: order.channelId,
    result: 'WARNING',
    description: `Đơn hàng \`${order.orderCode}\` đã chuyển sang trạng thái **${targetStatus}**.${reason ? `\nLý do: ${reason}` : ''}`,
  });

  return updated;
}

async function completeOrderAtomically(
  prisma: PrismaClient,
  input: {
    orderId: number;
    provider: string;
    providerTxId: string;
    amount: number;
    transferContent: string;
    bankName?: string | null;
    accountNumber?: string | null;
    rawPayload: string;
    verifiedBy: string;
    notes?: string;
  },
): Promise<{ order: Order; invoice: Invoice } | null> {
  return prisma.$transaction(async (tx) => {
    const now = new Date();

    // Conditional update prevents race conditions from concurrent duplicate webhooks
    const updatedCount = await tx.order.updateMany({
      where: { id: input.orderId, status: ORDER_STATUS.PENDING },
      data: {
        status: ORDER_STATUS.PAID,
        paidAt: now,
        ...(input.notes ? { notes: input.notes } : {}),
      },
    });

    if (updatedCount.count === 0) {
      return null;
    }

    const order = await tx.order.findUniqueOrThrow({ where: { id: input.orderId } });

    // Record transaction (unique providerTxId enforced by DB)
    await tx.transaction.create({
      data: {
        provider: input.provider,
        providerTxId: input.providerTxId,
        orderId: order.id,
        amount: input.amount,
        transferContent: input.transferContent,
        bankName: input.bankName || null,
        accountNumber: input.accountNumber || null,
        rawPayload: input.rawPayload,
        status: 'PAID',
        verifiedBy: input.verifiedBy,
        verifiedAt: now,
      },
    });

    // Decrement product stock if finite
    const product = await tx.product.findUnique({ where: { id: order.productId } });
    if (product && product.stockQuantity > 0) {
      await tx.product.update({
        where: { id: product.id },
        data: { stockQuantity: Math.max(0, product.stockQuantity - order.quantity) },
      });
    }

    // Generate unique invoice (unique orderId prevents duplicate invoices)
    const datePart = formatDateCompactVN(now);
    const invSeq = await nextSequence(tx, `INVOICE:${datePart}`);
    const invoiceCode = `INV-${datePart}-${String(invSeq).padStart(4, '0')}`;

    const invoice = await tx.invoice.create({
      data: {
        invoiceCode,
        orderId: order.id,
        userId: order.userId,
        amount: order.amount,
        paymentMethod: order.paymentMethod,
        channelId: order.channelId,
        issuedAt: now,
      },
    });

    // Update customer aggregate spend & purchase count
    await tx.user.update({
      where: { discordId: order.userId },
      data: {
        totalSpent: { increment: order.amount },
        completedOrders: { increment: 1 },
      },
    });

    return { order, invoice };
  });
}
