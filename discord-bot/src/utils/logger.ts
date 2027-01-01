import fs from 'fs';
import path from 'path';
import { env, getSecretValues } from '../config/env';

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const SENSITIVE_KEY_PATTERN = /(token|secret|apikey|api_key|password|authorization|credential)/i;

export function sanitizeString(input: string): string {
  let out = input;
  for (const secret of getSecretValues()) {
    if (secret && out.includes(secret)) {
      out = out.split(secret).join('[REDACTED]');
    }
  }
  out = out.replace(/(Bearer|Apikey)\s+[A-Za-z0-9._\-+/=]+/gi, '$1 [REDACTED]');
  out = out.replace(/(discord(?:app)?\.com\/api\/webhooks\/\d+\/)[A-Za-z0-9._\-]+/gi, '$1[REDACTED]');
  return out;
}

export function sanitizeData(value: unknown, depth = 0): unknown {
  if (depth > 6) return '[MaxDepth]';
  if (typeof value === 'string') return sanitizeString(value);
  if (value instanceof Error) {
    return {
      name: value.name,
      message: sanitizeString(value.message),
      stack: value.stack ? sanitizeString(value.stack) : undefined,
    };
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeData(item, depth + 1));
  }
  if (value && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        clean[k] = '[REDACTED]';
      } else {
        clean[k] = sanitizeData(v, depth + 1);
      }
    }
    return clean;
  }
  return value;
}

class Logger {
  private readonly logDir: string;
  private readonly minLevel: number;

  constructor() {
    this.logDir = path.resolve(process.cwd(), 'logs');
    this.minLevel = LEVEL_PRIORITY[env.LOG_LEVEL] ?? LEVEL_PRIORITY.info;
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  private getTimestamp(): string {
    return new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date());
  }

  private getDateKey(): string {
    return this.getTimestamp().slice(0, 10);
  }

  private write(level: LogLevel, message: string, meta?: unknown): void {
    if (LEVEL_PRIORITY[level] < this.minLevel) return;

    const ts = this.getTimestamp();
    const safeMsg = sanitizeString(message);
    const safeMeta = meta !== undefined ? sanitizeData(meta) : undefined;
    const metaStr = safeMeta !== undefined ? ` ${JSON.stringify(safeMeta)}` : '';
    const line = `[${ts}] [${level.toUpperCase()}] ${safeMsg}${metaStr}`;

    if (level === 'error') {
      console.error(line);
    } else if (level === 'warn') {
      console.warn(line);
    } else if (env.NODE_ENV !== 'test' || level !== 'debug') {
      console.log(line);
    }

    if (env.NODE_ENV !== 'test') {
      try {
        const dateKey = this.getDateKey();
        fs.appendFileSync(path.join(this.logDir, `bot-${dateKey}.log`), line + '\n', 'utf8');
        if (level === 'error') {
          fs.appendFileSync(path.join(this.logDir, `error-${dateKey}.log`), line + '\n', 'utf8');
        }
      } catch {
        // Never throw from file logging
      }
    }
  }

  debug(message: string, meta?: unknown): void {
    this.write('debug', message, meta);
  }

  info(message: string, meta?: unknown): void {
    this.write('info', message, meta);
  }

  warn(message: string, meta?: unknown): void {
    this.write('warn', message, meta);
  }

  error(message: string, meta?: unknown): void {
    this.write('error', message, meta);
  }
}

export const logger = new Logger();
