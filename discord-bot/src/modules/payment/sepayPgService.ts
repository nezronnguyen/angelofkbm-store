import { SePayPgClient } from 'sepay-pg-node';
import { Order } from '@prisma/client';
import { env } from '../../config/env';
import { escapeHtml, formatVND } from '../../utils/format';

export interface SePayPgRuntimeConfig {
  env: 'sandbox' | 'production';
  merchantId: string;
  secretKey: string;
  paymentMethod: 'BANK_TRANSFER' | 'NAPAS_BANK_TRANSFER';
  publicBaseUrl: string;
}

export function getSePayPgConfig(override?: Partial<SePayPgRuntimeConfig>): SePayPgRuntimeConfig {
  const mode = (override?.env || process.env.SEPAY_ENV || env.SEPAY_ENV) === 'production' ? 'production' : 'sandbox';
  const paymentMethod =
    (override?.paymentMethod || process.env.SEPAY_PAYMENT_METHOD || env.SEPAY_PAYMENT_METHOD) === 'NAPAS_BANK_TRANSFER'
      ? 'NAPAS_BANK_TRANSFER'
      : 'BANK_TRANSFER';

  return {
    env: mode,
    merchantId: (override?.merchantId ?? process.env.SEPAY_MERCHANT_ID ?? env.SEPAY_MERCHANT_ID).trim(),
    secretKey: (override?.secretKey ?? process.env.SEPAY_SECRET_KEY ?? env.SEPAY_SECRET_KEY).trim(),
    paymentMethod,
    publicBaseUrl: (override?.publicBaseUrl ?? process.env.PUBLIC_BASE_URL ?? env.PUBLIC_BASE_URL)
      .trim()
      .replace(/\/+$/, ''),
  };
}

export function isSePayPgConfigured(override?: Partial<SePayPgRuntimeConfig>): boolean {
  const cfg = getSePayPgConfig(override);
  return Boolean(cfg.merchantId && cfg.secretKey);
}

export function createSePayPgClient(override?: Partial<SePayPgRuntimeConfig>): SePayPgClient {
  const cfg = getSePayPgConfig(override);
  if (!cfg.merchantId || !cfg.secretKey) {
    throw new Error('SePay Payment Gateway chưa được cấu hình (thiếu SEPAY_MERCHANT_ID hoặc SEPAY_SECRET_KEY trong .env).');
  }
  return new SePayPgClient({
    env: cfg.env,
    merchant_id: cfg.merchantId,
    secret_key: cfg.secretKey,
  });
}

export function getOrderCheckoutPageUrl(orderCode: string, overrideBaseUrl?: string): string {
  const base = (overrideBaseUrl ?? process.env.PUBLIC_BASE_URL ?? env.PUBLIC_BASE_URL).trim().replace(/\/+$/, '');
  return `${base}/pay/${encodeURIComponent(orderCode)}`;
}

export interface SePayCheckoutSession {
  checkoutUrl: string;
  fields: Record<string, string | number | undefined>;
  env: 'sandbox' | 'production';
}

export function createSePayCheckoutSession(
  order: Pick<Order, 'orderCode' | 'amount' | 'transferContent' | 'userId' | 'productNameSnapshot'>,
  override?: Partial<SePayPgRuntimeConfig>,
): SePayCheckoutSession {
  const cfg = getSePayPgConfig(override);
  const client = createSePayPgClient(cfg);
  const checkoutUrl = client.checkout.initCheckoutUrl();
  const encodedOrder = encodeURIComponent(order.orderCode);

  const fields = client.checkout.initOneTimePaymentFields({
    operation: 'PURCHASE',
    payment_method: cfg.paymentMethod,
    order_invoice_number: order.orderCode,
    order_amount: order.amount,
    currency: 'VND',
    order_description: `${order.transferContent} - ${order.productNameSnapshot}`.slice(0, 200),
    customer_id: order.userId,
    success_url: `${cfg.publicBaseUrl}/payment/success?order=${encodedOrder}`,
    error_url: `${cfg.publicBaseUrl}/payment/error?order=${encodedOrder}`,
    cancel_url: `${cfg.publicBaseUrl}/payment/cancel?order=${encodedOrder}`,
  });

  return {
    checkoutUrl,
    fields: fields as unknown as Record<string, string | number | undefined>,
    env: cfg.env,
  };
}

export interface SePayRemoteOrderStatus {
  found: boolean;
  paid: boolean;
  orderStatus: string;
  amount: number;
  providerOrderId: string;
  raw: unknown;
}

export async function retrieveSePayOrderStatus(
  orderCode: string,
  override?: Partial<SePayPgRuntimeConfig>,
): Promise<SePayRemoteOrderStatus> {
  const client = createSePayPgClient(override);
  const response = await client.order.retrieve(orderCode);
  const body = response?.data ?? {};
  const data = body?.data ?? body;
  const orderObj = data?.order ?? data;

  const status = String(orderObj?.order_status || orderObj?.status || '').toUpperCase();
  const amount = Number(orderObj?.order_amount ?? orderObj?.amount ?? 0);
  const providerOrderId = String(orderObj?.order_id || orderObj?.id || orderCode);
  const paid = status === 'CAPTURED' || status === 'PAID' || status === 'COMPLETED';

  return {
    found: Boolean(orderObj && (orderObj.order_invoice_number || orderObj.order_id || status)),
    paid,
    orderStatus: status || 'UNKNOWN',
    amount,
    providerOrderId,
    raw: body,
  };
}

export function renderSePayAutoSubmitHtml(
  order: Pick<Order, 'orderCode' | 'amount' | 'productNameSnapshot'>,
  session: SePayCheckoutSession,
): string {
  const hiddenInputs = Object.entries(session.fields)
    .filter(([, value]) => value !== undefined && value !== null)
    .map(
      ([key, value]) =>
        `<input type="hidden" name="${escapeHtml(key)}" value="${escapeHtml(String(value))}" />`,
    )
    .join('\n      ');

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AngelOfBKM Store – Chuyển hướng thanh toán SePay</title>
  <style>
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #0b0b10; color: #f8fafc; font-family: 'Segoe UI', system-ui, sans-serif; padding: 20px; }
    .card { max-width: 460px; width: 100%; background: #14141d; border: 1px solid #6d28d9; border-radius: 16px; padding: 28px; text-align: center; box-shadow: 0 20px 60px rgba(109, 40, 217, 0.25); }
    h1 { margin: 0 0 8px; font-size: 20px; color: #fff; }
    .sub { color: #c0c0d0; font-size: 13px; margin-bottom: 18px; }
    .box { background: rgba(255,255,255,0.04); border: 1px solid #2a2442; border-radius: 10px; padding: 14px; text-align: left; font-size: 14px; line-height: 1.7; margin-bottom: 20px; }
    .btn { width: 100%; padding: 12px 18px; border: none; border-radius: 10px; background: linear-gradient(135deg, #7c3aed, #6d28d9); color: #fff; font-size: 15px; font-weight: 700; cursor: pointer; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 11px; background: rgba(124, 58, 237, 0.2); color: #c4b5fd; margin-bottom: 12px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">SePay Payment Gateway • ${escapeHtml(session.env.toUpperCase())}</div>
    <h1>ANGELOFBKM STORE</h1>
    <div class="sub">Đang chuyển hướng an toàn tới cổng thanh toán SePay...</div>
    <div class="box">
      <div><strong>Mã đơn hàng:</strong> ${escapeHtml(order.orderCode)}</div>
      <div><strong>Sản phẩm:</strong> ${escapeHtml(order.productNameSnapshot)}</div>
      <div><strong>Số tiền:</strong> ${escapeHtml(formatVND(order.amount, 'VNĐ'))}</div>
    </div>
    <form id="sepay-checkout-form" action="${escapeHtml(session.checkoutUrl)}" method="POST">
      ${hiddenInputs}
      <button class="btn" type="submit">💳 Thanh toán ngay với SePay</button>
    </form>
  </div>
  <script>
    window.addEventListener('DOMContentLoaded', function () {
      var form = document.getElementById('sepay-checkout-form');
      if (form) form.submit();
    });
  </script>
</body>
</html>`;
}

export function renderSePayResultPage(status: 'success' | 'error' | 'cancel', orderCode: string): string {
  const meta =
    status === 'success'
      ? {
          color: '#10b981',
          icon: '✅',
          title: 'THANH TOÁN THÀNH CÔNG!',
          desc: 'Cảm ơn bạn đã mua hàng tại AngelOfBKM Store. Hệ thống đang xác nhận tự động và gửi hóa đơn vào kênh Ticket Discord của bạn.',
        }
      : status === 'cancel'
        ? {
            color: '#f59e0b',
            icon: '⚠️',
            title: 'ĐÃ HỦY THANH TOÁN',
            desc: 'Bạn đã hủy phiên thanh toán. Bạn có thể quay lại kênh Ticket Discord và nhấn nút thanh toán lại hoặc gõ .qr bất kỳ lúc nào.',
          }
        : {
            color: '#ef4444',
            icon: '❌',
            title: 'THANH TOÁN THẤT BẠI',
            desc: 'Giao dịch chưa thể hoàn tất. Vui lòng kiểm tra lại và thử thanh toán lại trong Ticket Discord của bạn.',
          };

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AngelOfBKM Store – ${escapeHtml(meta.title)}</title>
  <style>
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #0b0b10; color: #f8fafc; font-family: 'Segoe UI', system-ui, sans-serif; padding: 20px; }
    .card { max-width: 480px; width: 100%; background: #14141d; border: 1px solid ${meta.color}; border-radius: 16px; padding: 30px; text-align: center; }
    .icon { font-size: 46px; margin-bottom: 10px; }
    h1 { margin: 0 0 10px; font-size: 20px; color: ${meta.color}; }
    p { color: #cbd5e1; font-size: 14px; line-height: 1.6; }
    .order { margin-top: 16px; padding: 10px 14px; background: rgba(255,255,255,0.04); border-radius: 8px; font-family: monospace; color: #e2d9ff; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">${meta.icon}</div>
    <h1>${escapeHtml(meta.title)}</h1>
    <p>${escapeHtml(meta.desc)}</p>
    ${orderCode ? `<div class="order">Order ID: ${escapeHtml(orderCode)}</div>` : ''}
  </div>
</body>
</html>`;
}
