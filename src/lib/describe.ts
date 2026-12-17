import { WEEK, fmtShort } from './dates';
import type { Task } from './types';

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
const dayName = (d: number) => WEEK.find((w) => w.d === d)?.label ?? '';

export function describeSchedule(t: Task): string {
  if (t.type === 'task') return t.endDate ? `Due ${fmtShort(t.endDate)}` : `From ${fmtShort(t.startDate)}`;
  if (t.type === 'challenge') return `${fmtShort(t.startDate)} – ${t.endDate ? fmtShort(t.endDate) : 'ongoing'}`;
  const r = t.recurrence ?? { kind: 'daily' };
  let base: string;
  switch (r.kind) {
    case 'daily': base = 'Every day'; break;
    case 'weekdays': {
      const w = [...(r.weekdays ?? [])];
      const s = new Set(w);
      base = s.size === 7 ? 'Every day' : s.size === 5 && ![0, 6].some((x) => s.has(x)) ? 'Weekdays' : s.size === 2 && s.has(0) && s.has(6) ? 'Weekends'
        : WEEK.filter((x) => s.has(x.d)).map((x) => x.label).join(', ');
      break;
    }
    case 'weekly': base = `Every ${dayName(r.weekday ?? 1)}`; break;
    case 'monthly': base = `Monthly on the ${ordinal(r.monthDay ?? 1)}`; break;
    case 'interval': base = (r.interval ?? 1) === 1 ? 'Every day' : `Every ${r.interval} days`; break;
  }
  return t.endDate ? `${base} · until ${fmtShort(t.endDate)}` : base;
}
