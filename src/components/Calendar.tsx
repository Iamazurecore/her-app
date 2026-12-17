import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addMonths, daysInMonth, fmtMonth, monthOf, monthStart, weekday, WEEK } from '../lib/dates';
import type { MonthKey } from '../lib/types';
import { IconButton, cx } from './ui';

export type CalTone = 'complete' | 'partial' | 'missed' | 'skipped' | 'none' | 'open' | 'future' | 'off';

const TONE: Record<CalTone, string> = {
  complete: 'bg-accent text-onaccent font-semibold',
  partial: 'bg-accent/35 text-ink font-medium',
  missed: 'ring-1 ring-inset ring-accent/40 text-ink/80',
  skipped: 'bg-bg2 text-mute line-through',
  none: 'text-mute/80',
  open: 'ring-2 ring-inset ring-accent text-accentink font-semibold',
  future: 'text-mute/40',
  off: 'text-mute/35',
};

export function MonthNav({ month, onChange, max }: { month: MonthKey; onChange: (m: MonthKey) => void; max?: MonthKey }) {
  return (
    <div className="flex items-center justify-between">
      <IconButton label="Previous month" onClick={() => onChange(addMonths(month, -1))}><ChevronLeft size={20} /></IconButton>
      <span className="font-display text-[19px]">{fmtMonth(month)}</span>
      <IconButton label="Next month" disabled={!!max && month >= max} className="disabled:opacity-30" onClick={() => onChange(addMonths(month, 1))}><ChevronRight size={20} /></IconButton>
    </div>
  );
}

export function Calendar({ month, tone, onPick, today, label }: {
  month: MonthKey; tone: (d: string) => CalTone; onPick?: (d: string) => void; today: string; label: (d: string) => string;
}) {
  const first = monthStart(month);
  const lead = (weekday(first) + 6) % 7; // Monday-first grid
  const n = daysInMonth(month);
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5 mb-1.5">
        {WEEK.map((w) => <span key={w.d} className="text-center text-[11px] text-mute uppercase tracking-wider">{w.label.slice(0, 1)}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1.5" role="grid" aria-label={fmtMonth(month)}>
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const t = tone(d);
          const clickable = !!onPick && d <= today;
          return (
            <button key={d} type="button" disabled={!clickable} onClick={() => onPick?.(d)} aria-label={label(d)}
              className={cx('aspect-square rounded-full grid place-items-center text-[13px] transition tap disabled:cursor-default', TONE[t], d === today && t !== 'open' && 'outline outline-2 outline-offset-1 outline-accent/60')}>
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Legend({ items }: { items: [CalTone, string][] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-4 text-[12px] text-mute">
      {items.map(([t, l]) => <span key={t} className="flex items-center gap-1.5"><span className={cx('h-3 w-3 rounded-full', TONE[t])} />{l}</span>)}
    </div>
  );
}

export const thisMonth = (today: string) => monthOf(today);
