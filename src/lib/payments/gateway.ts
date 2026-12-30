import crypto from "crypto";

export interface PaymentGatewayStatus {
  gatewayConfigured: boolean;
  providerName: string;
  manualBankConfigured: boolean;
  manualBankName: string | null;
  manualBankAccountName: string | null;
  manualBankAccountNumber: string | null;
}

export function getPaymentConfiguration(): PaymentGatewayStatus {
  const gatewayConfigured = Boolean(process.env.PAYMENT_SECRET_KEY?.trim());
  const bankName = process.env.MANUAL_BANK_NAME?.trim() || null;
  const accountName = process.env.MANUAL_BANK_ACCOUNT_NAME?.trim() || null;
  const accountNumber = process.env.MANUAL_BANK_ACCOUNT_NUMBER?.trim() || null;

  return {
    gatewayConfigured,
    providerName: process.env.PAYMENT_PROVIDER?.trim() || "manual",
    manualBankConfigured: Boolean(bankName && accountName && accountNumber),
    manualBankName: bankName,
    manualBankAccountName: accountName,
    manualBankAccountNumber: accountNumber,
  };
}

/**
 * Verifies an HMAC-SHA256 webhook signature from an external payment gateway.
 * Never marks an order as paid without a valid verified signature.
 */
export function verifyPaymentWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET?.trim();
  if (!secret || !signatureHeader) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");

  const provided = signatureHeader.replace(/^sha256=/i, "").trim();
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
