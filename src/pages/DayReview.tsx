import { ArrowLeft, Check, ChevronLeft, ChevronRight, Gift, Minus, NotebookPen, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Flame } from '../components/decor';
import { Bar, Button, Card, Empty, IconButton, ProgressRing, SectionTitle, cx } from '../components/ui';
import { saveNote, setCheckin } from '../lib/actions';
import { useData } from '../lib/data';
import { addDays, fmtLong } from '../lib/dates';
import { dayResult, evaluateReward, rewardStatus, streakFor, taskCompletion, type DayItem, type ItemState } from '../lib/engine';
import { iconFor } from '../lib/icons';
import { back, go } from '../lib/router';
import type { CheckInStatus } from '../lib/types';

export function DayReview({ date }: { date?: string }) {
  const { live, tasks, idx, today, entries, rewards } = useData();
  const d = !date || date > today ? today : date;
  const isToday = d === today;

  const r = useMemo(() => dayResult(d, isToday ? live : tasks, idx, today), [d, live, tasks, idx, today, isToday]);
  // Open one-time tasks belong on today's review too.
  const openTodos: DayItem[] = useMemo(() => (isToday
    ? live.filter((t) => t.type === 'task' && t.status === 'active' && t.startDate <= today && !taskCompletion(t, idx)).map((t) => ({ task: t, state: 'pending' as ItemState }))
    : []), [isToday, live, idx, today]);
  const items = [...r.items, ...openTodos];
  const counted = items.filter((i) => i.state !== 'skipped');
  const done = counted.filter((i) => i.state === 'completed').length;
  const pct = counted.length ? done / counted.length : 0;
  const allDone = counted.length > 0 && done === counted.length;

  const activeStreaks = live
    .filter((t) => t.trackStreak && t.type !== 'task')
    .map((t) => ({ t, s: streakFor(t, idx, today).current }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s);
  const rewardRows = rewards
    .map((rw) => ({ rw, ev: evaluateReward(rw, tasks, idx, entries, rewards, today) }))
    .filter((x) => rewardStatus(x.rw, x.ev, today) !== 'claimed')
    .slice(0, 3);

  return (
    <div>
      <div className="pt-safe flex items-center justify-between">
        <IconButton label="Back" onClick={() => back('/')}><ArrowLeft size={20} /></IconButton>
        <div className="flex items-center gap-1">
          <IconButton label="Previous day" onClick={() => go(`/day/${addDays(d, -1)}`)}><ChevronLeft size={20} /></IconButton>
          <IconButton label="Next day" disabled={isToday} className="disabled:opacity-30" onClick={() => go(`/day/${addDays(d, 1)}`)}><ChevronRight size={20} /></IconButton>
        </div>
      </div>
      <p className="text-[12px] uppercase tracking-[0.18em] text-mute mt-2">{isToday ? 'Daily check-in' : 'Looking back'}</p>
      <h1 className="text-[28px] leading-tight font-medium">{fmtLong(d)}</h1>

      <Card className={cx('mt-5 p-5 flex items-center gap-5', allDone && 'glow')}>
        <ProgressRing value={pct} size={92}><span className="font-display text-[22px]">{Math.round(pct * 100)}%</span></ProgressRing>
        <div>
          <p className="font-display text-[21px] leading-tight">{allDone ? 'Every single one ♡' : `${done} of ${counted.length} done`}</p>
          <p className="text-[13px] text-mute mt-1">{allDone ? 'A beautiful, complete day.' : isToday ? 'Mark each one honestly — skipping is allowed.' : 'You can correct anything here.'}</p>
        </div>
      </Card>

      <SectionTitle>{isToday ? 'Today’s list' : 'That day'}</SectionTitle>
      {items.length === 0 ? (
        <Empty icon={<NotebookPen size={22} />} title="Nothing was scheduled" text="Days without habits don’t count against you." />
      ) : (
        <div className="flex flex-col gap-2.5">
          {items.map((i) => <ReviewRow key={i.task.id} item={i} date={d} />)}
        </div>
      )}

      {isToday && activeStreaks.length > 0 && (
        <>
          <SectionTitle>Active streaks</SectionTitle>
          <div className="flex gap-2 flex-wrap">
            {activeStreaks.map(({ t, s }) => <span key={t.id} className="card flex items-center gap-1 pl-1.5 pr-3 py-1 text-[13px]"><Flame size={22} /> <b className="font-semibold">{s}</b> <span className="text-mute">{t.title}</span></span>)}
          </div>
        </>
      )}

      {isToday && rewardRows.length > 0 && (
        <>
          <SectionTitle>Rewards progress</SectionTitle>
          <div className="flex flex-col gap-2.5">
            {rewardRows.map(({ rw, ev }) => (
              <button key={rw.id} onClick={() => go('/rewards')} className="tap card p-3.5 flex items-center gap-3 text-left">
                <Gift size={18} className="text-accent shrink-0" />
                <span className="flex-1 min-w-0"><span className="block text-[14px] font-medium truncate">{rw.title}</span><Bar value={ev.progress} thin className="mt-1.5" /></span>
                <span className="text-[12px] text-mute">{Math.round(ev.progress * 100)}%</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ReviewRow({ item, date }: { item: DayItem; date: string }) {
  const { task: t, state, checkin } = item;
  const Icon = iconFor(t.icon);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState(checkin?.notes ?? '');
  const set = (s: CheckInStatus) => setCheckin(t.id, date, checkin?.status === s ? null : s);
  const opts: { s: CheckInStatus; label: string; I: typeof Check }[] = t.type === 'task'
    ? [{ s: 'completed', label: 'Done', I: Check }]
    : [{ s: 'completed', label: 'Done', I: Check }, { s: 'skipped', label: 'Skip', I: Minus }, { s: 'missed', label: 'Missed', I: X }];
  return (
    <div className="card p-3.5">
      <div className="flex items-center gap-3">
        <span className="grid place-items-center h-10 w-10 shrink-0 rounded-2xl" style={{ background: `${t.color ?? '#FF69B4'}22`, color: t.color ?? 'rgb(var(--accent))' }}><Icon size={19} /></span>
        <span className="flex-1 min-w-0">
          <span className="block font-medium truncate">{t.title}</span>
          <span className="block text-[12px] text-mute">{state === 'pending' ? 'Not checked in yet' : state === 'missed' && !checkin ? 'Not recorded — counts as missed' : state[0].toUpperCase() + state.slice(1)}</span>
        </span>
        {checkin && <IconButton label="Note" onClick={() => setNoteOpen((v) => !v)} className={checkin.notes ? 'text-accent' : ''}><NotebookPen size={17} /></IconButton>}
      </div>
      <div className="flex gap-2 mt-3">
        {opts.map(({ s, label, I }) => (
          <Button key={s} size="sm" variant={checkin?.status === s ? 'primary' : 'outline'} className="flex-1" onClick={() => set(s)} aria-pressed={checkin?.status === s}>
            <I size={15} /> {label}
          </Button>
        ))}
      </div>
      {noteOpen && checkin && (
        <textarea className="field mt-3 min-h-[64px]" placeholder="How did it go?" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => saveNote(t.id, date, note)} autoFocus />
      )}
    </div>
  );
}
