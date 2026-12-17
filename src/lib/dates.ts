import type { ISODate, MonthKey } from './types';

// All dates are local calendar days (the device's timezone). We never use UTC
// conversions for day math, so a check-in at 23:50 counts for that local day.

const pad = (n: number) => String(n).padStart(2, '0');

export function toISO(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Parse YYYY-MM-DD as local noon (noon avoids DST edge cases). */
export function fromISO(s: ISODate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function today(now: Date = new Date()): ISODate {
  return toISO(now);
}

export function addDays(s: ISODate, n: number): ISODate {
  const d = fromISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** Whole days from a to b (b - a). */
export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86_400_000);
}

export function weekday(s: ISODate): number {
  return fromISO(s).getDay();
}

export function monthOf(s: ISODate): MonthKey {
  return s.slice(0, 7);
}

export function daysInMonth(m: MonthKey): number {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y, mo, 0).getDate();
}

export function monthStart(m: MonthKey): ISODate {
  return `${m}-01`;
}

export function monthEnd(m: MonthKey): ISODate {
  return `${m}-${pad(daysInMonth(m))}`;
}

export function addMonths(m: MonthKey, n: number): MonthKey {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(y, mo - 1 + n, 1, 12);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function eachDay(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  if (from > to) return out;
  let d = from;
  // guard against runaway loops on bad input
  for (let i = 0; d <= to && i < 20_000; i++) {
    out.push(d);
    d = addDays(d, 1);
  }
  return out;
}

export const minDate = (a: ISODate, b: ISODate) => (a < b ? a : b);
export const maxDate = (a: ISODate, b: ISODate) => (a > b ? a : b);

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, opts);
export const fmtLong = (s: ISODate) => fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(fromISO(s));
export const fmtShort = (s: ISODate) => fmt({ day: 'numeric', month: 'short' }).format(fromISO(s));
export const fmtShortYear = (s: ISODate) => fmt({ day: 'numeric', month: 'short', year: 'numeric' }).format(fromISO(s));
export const fmtWeekdayShort = (s: ISODate) => fmt({ weekday: 'short' }).format(fromISO(s));
export const fmtMonth = (m: MonthKey) => fmt({ month: 'long', year: 'numeric' }).format(fromISO(monthStart(m)));
export const fmtMonthName = (m: MonthKey) => fmt({ month: 'long' }).format(fromISO(monthStart(m)));

export function fmtTime(t?: string): string {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  const d = new Date(2000, 0, 1, h, m);
  return fmt({ hour: 'numeric', minute: '2-digit' }).format(d);
}

export function partOfDay(now = new Date()): 'morning' | 'afternoon' | 'evening' {
  const h = now.getHours();
  if (h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  return 'evening';
}

/** Short weekday labels starting Monday, with their JS day numbers. */
export const WEEK = [
  { d: 1, label: 'Mon' }, { d: 2, label: 'Tue' }, { d: 3, label: 'Wed' }, { d: 4, label: 'Thu' },
  { d: 5, label: 'Fri' }, { d: 6, label: 'Sat' }, { d: 0, label: 'Sun' },
];
