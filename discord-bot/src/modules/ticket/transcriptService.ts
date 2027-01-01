import fs from 'fs';
import path from 'path';
import { AttachmentBuilder, Collection, Message, TextChannel } from 'discord.js';
import { Ticket, TicketMember, User } from '@prisma/client';
import { escapeHtml } from '../../utils/format';
import { formatDateTimeVN } from '../../utils/time';

export interface TranscriptMessageItem {
  id: string;
  authorId: string;
  authorTag: string;
  authorBot: boolean;
  avatarUrl?: string;
  content: string;
  createdAt: Date;
  attachments: Array<{ name: string; url: string; contentType?: string | null }>;
  embedsCount: number;
}

export interface GenerateTranscriptInput {
  ticket: Ticket & { creator?: User | null; claimer?: User | null; members?: (TicketMember & { user?: User | null })[] };
  categoryLabel: string;
  messages: TranscriptMessageItem[];
  format?: 'html' | 'txt';
}

export async function fetchAllChannelMessages(channel: TextChannel, maxMessages = 2500): Promise<TranscriptMessageItem[]> {
  const collected: Message[] = [];
  let lastId: string | undefined;

  while (collected.length < maxMessages) {
    const batch: Collection<string, Message> = await channel.messages.fetch({
      limit: 100,
      ...(lastId ? { before: lastId } : {}),
    });
    if (batch.size === 0) break;

    for (const msg of batch.values()) {
      collected.push(msg);
    }
    lastId = batch.last()?.id;
    if (batch.size < 100) break;
  }

  collected.reverse(); // chronological order

  return collected.map((m) => ({
    id: m.id,
    authorId: m.author.id,
    authorTag: m.author.tag || m.author.username,
    authorBot: m.author.bot,
    avatarUrl: m.author.displayAvatarURL({ size: 64 }),
    content: m.content || '',
    createdAt: m.createdAt,
    attachments: [...m.attachments.values()].map((a) => ({
      name: a.name || 'attachment',
      url: a.url,
      contentType: a.contentType,
    })),
    embedsCount: m.embeds.length,
  }));
}

export function renderTranscriptHtml(input: GenerateTranscriptInput): string {
  const { ticket, categoryLabel, messages } = input;
  const staffList = new Set<string>();
  if (ticket.claimer) staffList.add(`${ticket.claimer.username} (${ticket.claimer.discordId})`);
  for (const m of ticket.members || []) {
    if (m.role === 'STAFF' && m.user) {
      staffList.add(`${m.user.username} (${m.user.discordId})`);
    }
  }

  const creatorLabel = ticket.creator
    ? `${ticket.creator.username} (${ticket.creator.discordId})`
    : ticket.creatorId;

  const messageRows = messages
    .map((msg) => {
      const attachmentsHtml = msg.attachments
        .map(
          (a) =>
            `<div class="attachment">📎 <a href="${escapeHtml(a.url)}" target="_blank" rel="noopener">${escapeHtml(a.name)}</a></div>`,
        )
        .join('');

      const embedNote =
        msg.embedsCount > 0
          ? `<div class="embed-badge">📦 [${msg.embedsCount} Discord Embed${msg.embedsCount > 1 ? 's' : ''}]</div>`
          : '';

      return `
        <div class="msg ${msg.authorBot ? 'bot' : ''}">
          <div class="msg-head">
            <span class="author">${escapeHtml(msg.authorTag)}</span>
            ${msg.authorBot ? '<span class="badge">BOT</span>' : ''}
            <span class="uid">(${escapeHtml(msg.authorId)})</span>
            <span class="time">${escapeHtml(formatDateTimeVN(msg.createdAt))}</span>
          </div>
          <div class="content">${escapeHtml(msg.content || '').replace(/\n/g, '<br/>') || '<em class="muted">[No text content]</em>'}</div>
          ${embedNote}
          ${attachmentsHtml}
        </div>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AngelOfBKM Store Transcript – ${escapeHtml(ticket.ticketCode)}</title>
  <style>
    :root { --bg: #0b0b10; --card: #14141d; --border: #2a2442; --purple: #7c3aed; --silver: #c0c0d0; --white: #f8fafc; --muted: #94a3b8; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: 'Segoe UI', system-ui, sans-serif; background: var(--bg); color: var(--white); padding: 24px; }
    .container { max-width: 980px; margin: 0 auto; }
    .header { background: linear-gradient(135deg, #1b1230, #0f0f18); border: 1px solid var(--purple); border-radius: 14px; padding: 24px; margin-bottom: 20px; }
    .header h1 { margin: 0 0 8px; font-size: 22px; color: #fff; }
    .subtitle { color: var(--silver); font-size: 13px; margin-bottom: 16px; }
    .meta-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
    .meta-item { background: rgba(255,255,255,0.03); border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; font-size: 13px; }
    .meta-label { color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 4px; }
    .messages { display: flex; flex-direction: column; gap: 10px; }
    .msg { background: var(--card); border: 1px solid var(--border); border-radius: 10px; padding: 12px 16px; }
    .msg.bot { border-left: 3px solid var(--purple); }
    .msg-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; font-size: 13px; }
    .author { font-weight: 700; color: #e2d9ff; }
    .badge { background: var(--purple); color: #fff; font-size: 10px; padding: 2px 6px; border-radius: 4px; font-weight: 700; }
    .uid, .time { color: var(--muted); font-size: 12px; }
    .time { margin-left: auto; }
    .content { font-size: 14px; line-height: 1.5; word-break: break-word; color: var(--white); }
    .muted { color: var(--muted); }
    .embed-badge { margin-top: 6px; font-size: 12px; color: #a78bfa; }
    .attachment { margin-top: 6px; font-size: 13px; }
    .attachment a { color: #38bdf8; text-decoration: none; }
    .footer { margin-top: 24px; text-align: center; color: var(--muted); font-size: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🎫 ANGELOFBKM STORE – TICKET TRANSCRIPT</h1>
      <div class="subtitle">AngelOfBKM Management System • Archived Conversation Record</div>
      <div class="meta-grid">
        <div class="meta-item"><div class="meta-label">Ticket ID</div><div>${escapeHtml(ticket.ticketCode)}</div></div>
        <div class="meta-item"><div class="meta-label">Category</div><div>${escapeHtml(categoryLabel)}</div></div>
        <div class="meta-item"><div class="meta-label">Ticket Creator</div><div>${escapeHtml(creatorLabel)}</div></div>
        <div class="meta-item"><div class="meta-label">Assigned Staff</div><div>${escapeHtml(staffList.size > 0 ? [...staffList].join(', ') : 'Unassigned')}</div></div>
        <div class="meta-item"><div class="meta-label">Created At</div><div>${escapeHtml(formatDateTimeVN(ticket.createdAt))}</div></div>
        <div class="meta-item"><div class="meta-label">Closed At</div><div>${escapeHtml(ticket.closedAt ? formatDateTimeVN(ticket.closedAt) : 'Active / Open')}</div></div>
        <div class="meta-item"><div class="meta-label">Closing Reason</div><div>${escapeHtml(ticket.closeReason || 'N/A')}</div></div>
        <div class="meta-item"><div class="meta-label">Total Messages</div><div>${messages.length}</div></div>
      </div>
    </div>
    <div class="messages">
      ${messageRows || '<div class="msg"><em class="muted">Không có tin nhắn nào trong ticket.</em></div>'}
    </div>
    <div class="footer">Generated by AngelOfBKM Management System • ${escapeHtml(formatDateTimeVN(new Date()))}</div>
  </div>
</body>
</html>`;
}

export function renderTranscriptTxt(input: GenerateTranscriptInput): string {
  const { ticket, categoryLabel, messages } = input;
  const header = [
    '==================================================',
    'ANGELOFBKM STORE – TICKET TRANSCRIPT',
    '==================================================',
    `Ticket ID      : ${ticket.ticketCode}`,
    `Category       : ${categoryLabel}`,
    `Creator        : ${ticket.creator ? `${ticket.creator.username} (${ticket.creator.discordId})` : ticket.creatorId}`,
    `Assigned Staff : ${ticket.claimer ? `${ticket.claimer.username} (${ticket.claimer.discordId})` : 'Unassigned'}`,
    `Created At     : ${formatDateTimeVN(ticket.createdAt)}`,
    `Closed At      : ${ticket.closedAt ? formatDateTimeVN(ticket.closedAt) : 'Active / Open'}`,
    `Closing Reason : ${ticket.closeReason || 'N/A'}`,
    `Total Messages : ${messages.length}`,
    '--------------------------------------------------',
    '',
  ];

  const lines = messages.map((m) => {
    const att = m.attachments.length > 0 ? `\n  [Attachments: ${m.attachments.map((a) => `${a.name} (${a.url})`).join(', ')}]` : '';
    return `[${formatDateTimeVN(m.createdAt)}] ${m.authorTag} (${m.authorId}): ${m.content || '[No text]'}${att}`;
  });

  return [...header, ...lines].join('\n');
}

export function saveTranscriptFile(input: GenerateTranscriptInput): {
  filePath: string;
  fileName: string;
  content: string;
  attachment: AttachmentBuilder;
} {
  const format = input.format || 'html';
  const dir = path.resolve(process.cwd(), 'data', 'transcripts');
  fs.mkdirSync(dir, { recursive: true });

  const safeCode = input.ticket.ticketCode.replace(/[^a-zA-Z0-9_-]/g, '_');
  const fileName = `transcript-${safeCode}.${format}`;
  const filePath = path.join(dir, fileName);
  const content = format === 'txt' ? renderTranscriptTxt(input) : renderTranscriptHtml(input);

  fs.writeFileSync(filePath, content, 'utf8');

  return {
    filePath,
    fileName,
    content,
    attachment: new AttachmentBuilder(Buffer.from(content, 'utf8'), { name: fileName }),
  };
}
