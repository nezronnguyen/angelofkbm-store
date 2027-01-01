import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { TIMEZONE } from '../config/constants';

dayjs.extend(utc);
dayjs.extend(timezone);

export function nowVN(): dayjs.Dayjs {
  return dayjs().tz(TIMEZONE);
}

export function toVN(date: Date | string | number): dayjs.Dayjs {
  return dayjs(date).tz(TIMEZONE);
}

export function formatDateTimeVN(date: Date | string | number = new Date()): string {
  return toVN(date).format('DD/MM/YYYY HH:mm:ss') + ' (GMT+7)';
}

export function formatDateCompactVN(date: Date | string | number = new Date()): string {
  return toVN(date).format('YYYYMMDD');
}

export function getCurrentYearMonthVN(referenceDate: Date = new Date()): { year: number; month: number } {
  const vn = toVN(referenceDate);
  return {
    year: vn.year(),
    month: vn.month() + 1,
  };
}

/**
 * Returns exact UTC Date boundaries [start, end) for a calendar month in Asia/Ho_Chi_Minh.
 */
export function getMonthBoundsVN(year: number, month: number): { start: Date; end: Date; year: number; month: number } {
  const mm = String(month).padStart(2, '0');
  const startDayjs = dayjs.tz(`${year}-${mm}-01 00:00:00`, 'YYYY-MM-DD HH:mm:ss', TIMEZONE);
  const endDayjs = startDayjs.add(1, 'month');
  return {
    start: startDayjs.toDate(),
    end: endDayjs.toDate(),
    year,
    month,
  };
}

/**
 * Parses human duration like "10m", "2h", "7d", "30s", "1h30m" into seconds.
 */
export function parseDurationToSeconds(input: string): number | null {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return null;

  if (/^\d+$/.test(trimmed)) {
    const mins = Number(trimmed);
    return mins > 0 ? mins * 60 : null;
  }

  const regex = /(\d+)\s*(s|sec|secs|m|min|mins|h|hr|hrs|d|day|days|w|week|weeks)/g;
  let totalSeconds = 0;
  let matchedLength = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(trimmed)) !== null) {
    matchedLength += match[0].length;
    const value = Number(match[1]);
    const unit = match[2];
    if (unit.startsWith('s')) totalSeconds += value;
    else if (unit.startsWith('m')) totalSeconds += value * 60;
    else if (unit.startsWith('h')) totalSeconds += value * 3600;
    else if (unit.startsWith('d')) totalSeconds += value * 86400;
    else if (unit.startsWith('w')) totalSeconds += value * 604800;
  }

  if (totalSeconds <= 0 || trimmed.replace(/\s+/g, '').length !== matchedLength) {
    return null;
  }
  return totalSeconds;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return `${s}s`;
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const remSec = s % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (mins > 0) parts.push(`${mins}m`);
  if (remSec > 0 && days === 0) parts.push(`${remSec}s`);
  return parts.join(' ');
}
