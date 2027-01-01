import { env } from '../../config/env';
import { logger } from '../../utils/logger';

export interface FiveMBridgeEvent {
  event: 'WHITELIST_APPROVED' | 'CHARACTER_APPROVED' | 'BAN_APPEAL_APPROVED' | 'SERVER_ANNOUNCEMENT' | 'MAINTENANCE';
  guildId: string;
  discordUserId?: string;
  submissionCode?: string;
  payload: Record<string, unknown>;
}

export interface IFiveMAdapter {
  isConfigured(apiUrl?: string | null): boolean;
  dispatchEvent(event: FiveMBridgeEvent, apiUrl?: string | null): Promise<{ delivered: boolean; status?: number }>;
}

/**
 * Modular HTTP bridge adapter prepared for external FiveM resources & server APIs.
 */
export class HttpFiveMAdapter implements IFiveMAdapter {
  isConfigured(apiUrl?: string | null): boolean {
    const resolved = apiUrl || env.FIVEM_API_URL;
    return Boolean(resolved && resolved.trim().startsWith('http'));
  }

  async dispatchEvent(event: FiveMBridgeEvent, apiUrl?: string | null): Promise<{ delivered: boolean; status?: number }> {
    const url = (apiUrl || env.FIVEM_API_URL || '').trim();
    if (!url || !url.startsWith('http')) {
      return { delivered: false };
    }

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (env.FIVEM_API_SECRET) {
        headers['x-fivem-secret'] = env.FIVEM_API_SECRET;
      }

      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...event, timestamp: new Date().toISOString() }),
        signal: AbortSignal.timeout(5000),
      });

      return { delivered: res.ok, status: res.status };
    } catch (err) {
      logger.warn('FiveM external API webhook dispatch failed', { event: event.event, error: String(err) });
      return { delivered: false };
    }
  }
}

export const fivemAdapter: IFiveMAdapter = new HttpFiveMAdapter();
