import QRCode from 'qrcode';

export interface VietQRParams {
  bankBin: string;
  accountNumber: string;
  accountHolder: string;
  amount: number;
  transferContent: string;
}

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

/**
 * CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) required by EMVCo / VietQR specification.
 */
export function computeCrc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Builds a valid NAPAS 247 / EMVCo VietQR string scannable by Vietnamese banking apps.
 */
export function buildVietQREmvPayload(params: VietQRParams): string {
  const bin = params.bankBin.replace(/\D/g, '');
  const account = params.accountNumber.trim();
  const amount = Math.max(0, Math.round(params.amount));
  const content = params.transferContent
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 \-_.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 50);

  // Tag 38: Merchant Account Information (VietQR / NAPAS)
  const beneficiaryInfo = tlv('00', bin) + tlv('01', account);
  const merchantAccountInfo =
    tlv('00', 'A000000727') + // NAPAS AID
    tlv('01', beneficiaryInfo) +
    tlv('02', 'QRIBFTTA'); // Fast transfer to account

  const additionalData = content ? tlv('08', content) : '';

  const basePayload =
    tlv('00', '01') + // Payload Format Indicator
    tlv('01', amount > 0 ? '12' : '11') + // 12 = Dynamic QR with amount
    tlv('38', merchantAccountInfo) +
    tlv('53', '704') + // Currency: VND (704)
    (amount > 0 ? tlv('54', String(amount)) : '') +
    tlv('58', 'VN') + // Country Code
    (additionalData ? tlv('62', additionalData) : '') +
    '6304'; // CRC tag + length

  const crc = computeCrc16Ccitt(basePayload);
  return basePayload + crc;
}

/**
 * Builds a VietQR quick-link image URL (compatible with img.vietqr.io).
 */
export function buildVietQRImageUrl(params: VietQRParams, template: 'compact2' | 'compact' | 'qr_only' = 'compact2'): string {
  const bankBin = encodeURIComponent(params.bankBin.trim());
  const acc = encodeURIComponent(params.accountNumber.trim());
  const qs = new URLSearchParams({
    amount: String(Math.round(params.amount)),
    addInfo: params.transferContent.trim(),
    accountName: params.accountHolder.trim(),
  });
  return `https://img.vietqr.io/image/${bankBin}-${acc}-${template}.png?${qs.toString()}`;
}

/**
 * Renders the EMVCo VietQR payload into a crisp PNG Buffer for Discord attachment.
 */
export async function generateVietQRPngBuffer(params: VietQRParams): Promise<{ buffer: Buffer; payload: string }> {
  const payload = buildVietQREmvPayload(params);
  const buffer = await QRCode.toBuffer(payload, {
    type: 'png',
    width: 480,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#111118',
      light: '#FFFFFF',
    },
  });
  return { buffer, payload };
}
